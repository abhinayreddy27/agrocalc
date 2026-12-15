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
  return jsonRes({
    ok: true,
    dbConnected: false,
    message: "Cloud DB not attached on Cloudflare Pages; farm records stay saved offline on this device.",
  });
};

export const onRequestPost = async () => {
  return jsonRes({
    ok: true,
    dbConnected: false,
    syncedAt: null,
    message: "Saved offline on this device (connect PostgreSQL / D1 for multi-device sync).",
  });
};
