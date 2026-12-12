import crypto from "node:crypto";

export type AdminRole = "admin" | "editor";

export interface AdminSession {
  role: AdminRole;
  sub: string;
  exp: number;
}

const COOKIE_NAME = "agro_admin_session";

function getEnv(name: string): string {
  const netlifyGet = (globalThis as { Netlify?: { env?: { get: (k: string) => string | undefined } } }).Netlify?.env?.get;
  return (netlifyGet ? netlifyGet(name) : undefined) ?? process.env[name] ?? "";
}

function getSigningSecret(): string {
  const explicit = getEnv("AGRO_ADMIN_JWT_SECRET");
  if (explicit && explicit.length >= 16) return explicit;
  const adminPw = getEnv("AGRO_ADMIN_PASSWORD");
  if (!adminPw) return "";
  return crypto.createHash("sha256").update(`agrocalc-session:${adminPw}`).digest("hex");
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isAuthConfigured(): boolean {
  return Boolean(getEnv("AGRO_ADMIN_PASSWORD"));
}

export function verifyPasswordAndGetRole(password: string): AdminRole | null {
  const adminPw = getEnv("AGRO_ADMIN_PASSWORD");
  const editorPw = getEnv("AGRO_EDITOR_PASSWORD");
  if (adminPw && safeEqualString(password, adminPw)) return "admin";
  if (editorPw && safeEqualString(password, editorPw)) return "editor";
  return null;
}

export function createSessionToken(role: AdminRole, sub = "agro-staff"): string {
  const secret = getSigningSecret();
  if (!secret) throw new Error("AGRO_ADMIN_PASSWORD not configured");
  const payload: AdminSession = {
    role,
    sub,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): AdminSession | null {
  const secret = getSigningSecret();
  if (!secret || !token || token.length > 2048 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [body, sig] = token.split(".");
  const expectedSig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  if (!safeEqualString(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AdminSession;
    if (!decoded || typeof decoded.sub !== "string" || !Number.isSafeInteger(decoded.exp) || decoded.exp <= Date.now()) return null;
    if (decoded.role !== "admin" && decoded.role !== "editor") return null;
    return decoded;
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: Request): string {
  const auth = req.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const cookieHeader = req.headers.get("cookie") || "";
  const parts = cookieHeader.split(";").map((p) => p.trim());
  for (const part of parts) {
    if (part.startsWith(`${COOKIE_NAME}=`)) {
      try {
        return decodeURIComponent(part.slice(COOKIE_NAME.length + 1));
      } catch {
        return "";
      }
    }
  }
  return "";
}

export function requireSession(req: Request, allowedRoles: AdminRole[] = ["admin", "editor"]): AdminSession | null {
  const token = extractTokenFromRequest(req);
  const session = verifySessionToken(token);
  if (!session) return null;
  if (!allowedRoles.includes(session.role)) return null;
  return session;
}

export function buildSessionCookie(token: string, maxAgeSeconds = 43200): string {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}; Secure`;
}

export function buildClearCookie(): string {
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure`;
}
