import type { Config } from "@netlify/functions";
import { requireSession } from "./_lib/auth.mts";
import { getOptionalDb } from "./_lib/db.mts";
import { jsonResponse, sanitizeText } from "./_lib/http.mts";

export default async (req: Request) => {
  const db = getOptionalDb();

  if (req.method === "POST") {
    let body: { name?: string; village?: string; category?: string; message?: string };
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON" }, 400);
    }

    const message = sanitizeText(body.message, 1000);
    if (message.length < 5) {
      return jsonResponse({ ok: false, error: "Feedback message must be at least 5 characters." }, 400);
    }

    const name = sanitizeText(body.name || "Farmer", 80);
    const village = sanitizeText(body.village || "", 80);
    const category = sanitizeText(body.category || "general", 40);

    if (!db) {
      return jsonResponse(
        {
          ok: true,
          dbConnected: false,
          message: "Feedback validated. Attach Netlify Database (NETLIFY_DB_URL) to store feedback centrally.",
        },
        201
      );
    }

    try {
      const rows = await db.sql`
        INSERT INTO user_feedback (name, village, category, message)
        VALUES (${name}, ${village}, ${category}, ${message})
        RETURNING id, created_at
      `;
      return jsonResponse({ ok: true, dbConnected: true, id: rows[0]?.id, createdAt: rows[0]?.created_at }, 201);
    } catch (err) {
      return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "DB error" }, 500);
    }
  }

  // GET / PATCH require authenticated admin/editor session
  const session = requireSession(req, ["admin", "editor"]);
  if (!session) {
    return jsonResponse({ ok: false, error: "Unauthorized: Admin authentication required." }, 401);
  }

  if (!db) {
    return jsonResponse({ ok: true, dbConnected: false, items: [] });
  }

  if (req.method === "GET") {
    const items = await db.sql`SELECT * FROM user_feedback ORDER BY created_at DESC LIMIT 100`;
    return jsonResponse({ ok: true, dbConnected: true, items });
  }

  if (req.method === "PATCH") {
    const body = (await req.json()) as { id?: number; status?: string };
    const id = Number(body.id);
    const status = ["open", "reviewed", "resolved"].includes(String(body.status)) ? String(body.status) : "reviewed";
    if (!Number.isInteger(id) || id <= 0) {
      return jsonResponse({ ok: false, error: "Valid feedback id required" }, 400);
    }
    await db.sql`UPDATE user_feedback SET status = ${status} WHERE id = ${id}`;
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
};

export const config: Config = {
  path: "/api/feedback",
  method: ["GET", "POST", "PATCH"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 25,
  },
};
