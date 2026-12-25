import { checkRateLimit } from "../../netlify/functions/_lib/rate-limit.mts";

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

function sanitizeText(val: unknown, maxLen: number): string {
  return String(val ?? "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export const onRequestGet = async () => {
  return jsonRes({ ok: false, error: "Admin authentication required." }, 401);
};

export const onRequestPost = async (context: { request: Request }) => {
  const rl = checkRateLimit(context.request, "feedback", 10, 60_000);
  if (!rl.allowed) {
    return jsonRes(
      { ok: false, error: `Rate limit exceeded. Please retry in ${rl.retryAfterSec}s.` },
      429,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  let body: { name?: string; village?: string; category?: string; message?: string };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return jsonRes({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  const message = sanitizeText(body.message, 1000);
  if (message.length < 5) {
    return jsonRes({ ok: false, error: "Please enter at least 5 characters." }, 400);
  }

  return jsonRes(
    {
      ok: true,
      dbConnected: false,
      message: "Feedback received. Thank you for helping improve AgroCalc!",
    },
    201
  );
};
