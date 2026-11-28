export function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export function sanitizeText(input: unknown, maxLen = 500): string {
  return String(input ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function readEnv(name: string): string {
  const netlifyGet = (globalThis as { Netlify?: { env?: { get: (k: string) => string | undefined } } }).Netlify?.env?.get;
  const nodeVal = typeof process !== "undefined" ? process.env?.[name] : undefined;
  return (netlifyGet ? netlifyGet(name) : undefined) ?? nodeVal ?? "";
}
