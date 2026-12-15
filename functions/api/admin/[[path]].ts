function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = async (context: { request: Request; env?: Record<string, string | undefined> }) => {
  const url = new URL(context.request.url);
  const subPath = url.pathname.replace(/^\/api\/admin\/?/, "");
  const authConfigured = Boolean((context.env?.AGRO_ADMIN_PASSWORD || "").trim());

  if (subPath === "session" && context.request.method === "GET") {
    return jsonRes({ authenticated: false, role: null, authConfigured });
  }

  if (subPath === "news" && context.request.method === "GET") {
    return jsonRes({ ok: true, items: [] });
  }

  if (subPath === "logout" && context.request.method === "POST") {
    return jsonRes({ ok: true, authenticated: false });
  }

  if (subPath === "login" && context.request.method === "POST") {
    return jsonRes(
      {
        ok: false,
        error: authConfigured
          ? "Admin database session storage is not configured on Cloudflare Pages yet."
          : "AGRO_ADMIN_PASSWORD is not configured in Cloudflare Pages environment variables.",
      },
      authConfigured ? 501 : 401
    );
  }

  return jsonRes({ ok: false, error: "Authentication required." }, 401);
};
