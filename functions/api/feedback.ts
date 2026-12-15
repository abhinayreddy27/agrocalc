function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const onRequestGet = async () => {
  return jsonRes({ ok: false, error: "Admin authentication required." }, 401);
};

export const onRequestPost = async (context: { request: Request }) => {
  let body: { name?: string; village?: string; category?: string; message?: string };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return jsonRes({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  const message = String(body.message || "").trim();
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
