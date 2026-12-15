import type { Config } from "@netlify/functions";
import {
  buildClearCookie,
  buildSessionCookie,
  createSessionToken,
  isAuthConfigured,
  requireSession,
  verifyPasswordAndGetRole,
} from "./_lib/auth.mts";
import { getOptionalDb } from "./_lib/db.mts";
import { jsonResponse, readEnv, sanitizeText } from "./_lib/http.mts";

function validateHttpUrl(raw: unknown): string {
  const s = sanitizeText(raw, 400);
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
  } catch {}
  return "";
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const path = url.pathname;
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if ((origin && origin !== url.origin) || req.headers.get("sec-fetch-site") === "cross-site") {
      return jsonResponse({ ok: false, error: "Cross-origin request denied." }, 403, { "Cache-Control": "no-store" });
    }
  }
  const db = getOptionalDb();

  // 1. Session Status
  if (path === "/api/admin/session" && req.method === "GET") {
    const session = requireSession(req, ["admin", "editor"]);
    return jsonResponse({
      ok: true,
      authConfigured: isAuthConfigured(),
      authenticated: Boolean(session),
      role: session?.role ?? null,
      expiresAt: session?.exp ? new Date(session.exp).toISOString() : null,
    }, 200, { "Cache-Control": "no-store" });
  }

  // 2. Login (Server-side password verification + HMAC HttpOnly cookie)
  if (path === "/api/admin/login" && req.method === "POST") {
    if (!isAuthConfigured()) {
      return jsonResponse(
        {
          ok: false,
          status: "unconfigured",
          error: "Admin authentication is not configured yet. Set AGRO_ADMIN_PASSWORD in Netlify Environment Variables.",
        },
        503
      );
    }

    let body: { password?: string; username?: string };
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400);
    }

    if (!body || typeof body.password !== "string" || body.password.length > 1024) {
      return jsonResponse({ ok: false, error: "Invalid admin credentials." }, 401, { "Cache-Control": "no-store" });
    }
    const password = body.password;
    const role = verifyPasswordAndGetRole(password);
    if (!role) {
      return jsonResponse({ ok: false, error: "Invalid admin credentials." }, 401);
    }

    const sub = sanitizeText(body.username || role, 40);
    const token = createSessionToken(role, sub);
    return jsonResponse(
      {
        ok: true,
        authenticated: true,
        role,
        token,
      },
      200,
      { "Set-Cookie": buildSessionCookie(token), "Cache-Control": "no-store" }
    );
  }

  // 3. Logout
  if (path === "/api/admin/logout" && req.method === "POST") {
    return jsonResponse({ ok: true, authenticated: false }, 200, {
      "Set-Cookie": buildClearCookie(),
      "Cache-Control": "no-store",
    });
  }

  // 4. Published News (Public GET; Admin/Editor POST & DELETE)
  if (path === "/api/admin/news") {
    if (req.method === "GET") {
      if (!db) return jsonResponse({ ok: true, dbConnected: false, items: [] });
      try {
        const items = await db.sql`SELECT * FROM admin_news ORDER BY created_at DESC LIMIT 50`;
        return jsonResponse({ ok: true, dbConnected: true, items });
      } catch {
        return jsonResponse({ ok: false, dbConnected: false, items: [], error: "Published news is temporarily unavailable." }, 503);
      }
    }

    const session = requireSession(req, ["admin", "editor"]);
    if (!session) {
      return jsonResponse({ ok: false, error: "Unauthorized: Server-side admin login required." }, 401);
    }

    if (!db) {
      return jsonResponse(
        {
          ok: false,
          error: "Netlify Database (NETLIFY_DB_URL) is required to publish global news articles.",
        },
        503
      );
    }

    if (req.method === "POST") {
      let body: Record<string, unknown>;
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400);
      }
      const title = sanitizeText(body.title, 180);
      const content = sanitizeText(body.content, 2000);
      const allowedCats = ["tg-news", "india-news", "schemes", "weather", "mandi"];
      const rawCat = sanitizeText(body.category || "tg-news", 40);
      const category = allowedCats.includes(rawCat) ? rawCat : "tg-news";
      const tag = sanitizeText(body.tag || "UPDATE", 40);
      const videoUrl = validateHttpUrl(body.videoUrl);
      const officialUrl = validateHttpUrl(body.officialUrl);
      const sendPush = Boolean(body.sendPush);

      if ((body.videoUrl && !videoUrl) || (body.officialUrl && !officialUrl)) {
        return jsonResponse({ ok: false, error: "URLs must use valid http:// or https:// protocol only." }, 400);
      }

      if (title.length < 4 || content.length < 10) {
        return jsonResponse({ ok: false, error: "Title (4+ chars) and content (10+ chars) are required." }, 400);
      }

      const id = `news-${Date.now()}`;
      await db.sql`
        INSERT INTO admin_news (id, title, category, tag, content, video_url, official_url, published_by)
        VALUES (${id}, ${title}, ${category}, ${tag}, ${content}, ${videoUrl}, ${officialUrl}, ${session.role})
      `;
      return jsonResponse({ ok: true, id, pushAuthorized: sendPush }, 201);
    }

    if (req.method === "DELETE") {
      if (session.role !== "admin") {
        return jsonResponse({ ok: false, error: "Forbidden: Only admin role may delete published items." }, 403);
      }
      const id = sanitizeText(url.searchParams.get("id"), 80);
      if (!id) return jsonResponse({ ok: false, error: "id is required" }, 400);
      await db.sql`DELETE FROM admin_news WHERE id = ${id}`;
      return jsonResponse({ ok: true });
    }
  }

  // 5. Content Management (Calculators, Crops, Schemes, Sources) - Admin/Editor
  if (path === "/api/admin/content") {
    if (req.method === "GET") {
      if (!db) return jsonResponse({ ok: true, dbConnected: false, items: [] });
      const items = await db.sql`SELECT * FROM admin_content_items ORDER BY updated_at DESC LIMIT 100`;
      return jsonResponse({ ok: true, dbConnected: true, items });
    }

    const session = requireSession(req, ["admin", "editor"]);
    if (!session) {
      return jsonResponse({ ok: false, error: "Unauthorized" }, 401);
    }
    if (!db) {
      return jsonResponse({ ok: false, error: "Netlify Database (NETLIFY_DB_URL) required." }, 503);
    }
    if (req.method === "POST") {
      const body = (await req.json()) as Record<string, unknown>;
      const itemType = ["calculator", "crop", "scheme", "source"].includes(String(body.itemType))
        ? String(body.itemType)
        : "crop";
      const title = sanitizeText(body.title, 150);
      if (!title) return jsonResponse({ ok: false, error: "title is required" }, 400);
      const id = sanitizeText(body.id || `${itemType}-${Date.now()}`, 80);
      const payload = typeof body.payload === "object" && body.payload !== null ? body.payload : {};
      const enabled = body.enabled !== false;

      await db.sql`
        INSERT INTO admin_content_items (id, item_type, title, payload, enabled, updated_at)
        VALUES (${id}, ${itemType}, ${title}, ${JSON.stringify(payload)}::jsonb, ${enabled}, NOW())
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          payload = EXCLUDED.payload,
          enabled = EXCLUDED.enabled,
          updated_at = NOW()
      `;
      return jsonResponse({ ok: true, id });
    }
  }

  // 6. API Health Monitor (Admin-only)
  if (path === "/api/admin/health" && req.method === "GET") {
    const session = requireSession(req, ["admin", "editor"]);
    if (!session) {
      return jsonResponse({ ok: false, error: "Unauthorized: Admin login required." }, 401);
    }

    let dbStatus = { configured: Boolean(db), ok: false, error: null as string | null };
    let recentLogs: unknown[] = [];
    if (db) {
      try {
        await db.sql`SELECT 1 AS ok`;
        dbStatus.ok = true;
        recentLogs = await db.sql`SELECT * FROM api_health_logs ORDER BY checked_at DESC LIMIT 25`;
      } catch (err) {
        dbStatus.error = err instanceof Error ? err.message : "DB query failed";
      }
    }

    return jsonResponse({
      ok: true,
      checkedAt: new Date().toISOString(),
      environment: {
        NETLIFY_DB_URL: Boolean(process.env.NETLIFY_DB_URL || process.env.DATABASE_URL),
        AGRO_ADMIN_PASSWORD: isAuthConfigured(),
        IBJA_API_URL: Boolean(readEnv("IBJA_API_URL")),
        IBJA_API_KEY: Boolean(readEnv("IBJA_API_KEY")),
        DATA_GOV_API_KEY: Boolean(readEnv("DATA_GOV_API_KEY")),
        GOLDAPI_KEY: Boolean(readEnv("GOLDAPI_KEY")),
        GEMINI_API_KEY: Boolean(readEnv("GEMINI_API_KEY")),
        IMD_API_KEY: Boolean(readEnv("IMD_API_KEY")),
        OPENWEATHER_API_KEY: Boolean(readEnv("OPENWEATHER_API_KEY")),
      },
      database: dbStatus,
      recentLogs,
    });
  }

  return jsonResponse({ ok: false, error: "Not found or method not allowed" }, 404);
};

export const config: Config = {
  path: [
    "/api/admin/login",
    "/api/admin/logout",
    "/api/admin/session",
    "/api/admin/news",
    "/api/admin/content",
    "/api/admin/health",
  ],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 30,
  },
};
