import { checkRateLimit } from "../../../netlify/functions/_lib/rate-limit.mts";

type AdminRole = "admin" | "editor";

interface AdminSession {
  role: AdminRole;
  sub: string;
  exp: number;
}

const COOKIE_NAME = "agro_admin_session";
const enc = new TextEncoder();

function jsonRes(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function safeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function getSigningSecret(env: Record<string, string | undefined>): Promise<string> {
  const explicit = (env.AGRO_ADMIN_JWT_SECRET || "").trim();
  if (explicit.length >= 16) return explicit;
  const adminPw = (env.AGRO_ADMIN_PASSWORD || "").trim();
  if (!adminPw) return "";
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`agrocalc-session:${adminPw}`));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSign(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return toBase64Url(new Uint8Array(sigBuf));
}

async function createSessionToken(role: AdminRole, sub: string, env: Record<string, string | undefined>): Promise<string> {
  const secret = await getSigningSecret(env);
  if (!secret) throw new Error("AGRO_ADMIN_PASSWORD not configured");
  const payload: AdminSession = {
    role,
    sub,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const body = toBase64Url(enc.encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, body);
  return `${body}.${sig}`;
}

async function verifySessionToken(token: string, env: Record<string, string | undefined>): Promise<AdminSession | null> {
  const secret = await getSigningSecret(env);
  if (!secret || !token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expectedSig = await hmacSign(secret, body);
  if (!safeEqualBytes(enc.encode(sig), enc.encode(expectedSig))) return null;
  try {
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as AdminSession;
    if (!decoded || typeof decoded.exp !== "number" || decoded.exp < Date.now()) return null;
    if (decoded.role !== "admin" && decoded.role !== "editor") return null;
    return decoded;
  } catch {
    return null;
  }
}

function extractToken(req: Request): string {
  const auth = req.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const cookieHeader = req.headers.get("cookie") || "";
  for (const part of cookieHeader.split(";").map((p) => p.trim())) {
    if (part.startsWith(`${COOKIE_NAME}=`)) {
      try {
        return decodeURIComponent(part.slice(COOKIE_NAME.length + 1));
      } catch {
        return part.slice(COOKIE_NAME.length + 1);
      }
    }
  }
  return "";
}

function verifyPasswordAndGetRole(password: string, env: Record<string, string | undefined>): AdminRole | null {
  const adminPw = (env.AGRO_ADMIN_PASSWORD || "").trim();
  const editorPw = (env.AGRO_EDITOR_PASSWORD || "").trim();
  const pwBytes = enc.encode(password);
  if (adminPw && safeEqualBytes(pwBytes, enc.encode(adminPw))) return "admin";
  if (editorPw && safeEqualBytes(pwBytes, enc.encode(editorPw))) return "editor";
  return null;
}

export const onRequest = async (context: { request: Request; env?: Record<string, string | undefined> }) => {
  const env = context.env || {};
  const url = new URL(context.request.url);
  const subPath = url.pathname.replace(/^\/api\/admin\/?/, "");
  const authConfigured = Boolean((env.AGRO_ADMIN_PASSWORD || "").trim());

  if (subPath === "session" && context.request.method === "GET") {
    const session = authConfigured ? await verifySessionToken(extractToken(context.request), env) : null;
    return jsonRes({
      ok: true,
      authConfigured,
      authenticated: Boolean(session),
      role: session?.role ?? null,
      expiresAt: session?.exp ? new Date(session.exp).toISOString() : null,
    });
  }

  if (subPath === "news" && context.request.method === "GET") {
    return jsonRes({ ok: true, dbConnected: false, items: [] });
  }

  if (subPath === "logout" && context.request.method === "POST") {
    return jsonRes(
      { ok: true, authenticated: false },
      200,
      { "Set-Cookie": `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure` }
    );
  }

  if (subPath === "login" && context.request.method === "POST") {
    const rl = checkRateLimit(context.request, "admin-login", 5, 60_000);
    if (!rl.allowed) {
      return jsonRes(
        { ok: false, error: `Too many login attempts. Retry in ${rl.retryAfterSec}s.` },
        429,
        { "Retry-After": String(rl.retryAfterSec) }
      );
    }
    if (!authConfigured) {
      return jsonRes(
        { ok: false, status: "unconfigured", error: "AGRO_ADMIN_PASSWORD is not configured in Cloudflare Pages secrets." },
        503
      );
    }
    let body: { password?: string; username?: string };
    try {
      body = (await context.request.json()) as typeof body;
    } catch {
      return jsonRes({ ok: false, error: "Invalid JSON payload" }, 400);
    }
    const role = verifyPasswordAndGetRole(String(body.password || ""), env);
    if (!role) {
      return jsonRes({ ok: false, error: "Invalid admin credentials." }, 401);
    }
    const sub = String(body.username || role).replace(/[<>]/g, "").trim().slice(0, 40) || role;
    const token = await createSessionToken(role, sub, env);
    return jsonRes(
      { ok: true, authenticated: true, role, token },
      200,
      { "Set-Cookie": `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200; Secure` }
    );
  }

  if (subPath === "health" && context.request.method === "GET") {
    const session = authConfigured ? await verifySessionToken(extractToken(context.request), env) : null;
    if (!session) {
      return jsonRes({ ok: false, error: "Authentication required." }, 401);
    }
    return jsonRes({
      ok: true,
      checkedAt: new Date().toISOString(),
      environment: {
        AGRO_ADMIN_PASSWORD: authConfigured,
        AGRO_ADMIN_JWT_SECRET: Boolean((env.AGRO_ADMIN_JWT_SECRET || "").trim()),
        DATA_GOV_API_KEY: Boolean((env.DATA_GOV_API_KEY || "").trim()),
        GEMINI_API_KEY: Boolean((env.GEMINI_API_KEY || "").trim()),
      },
      database: { configured: Boolean(env.DB), ok: false },
    });
  }

  return jsonRes({ ok: false, error: "Authentication required." }, 401);
};
