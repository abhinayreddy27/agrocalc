function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": status === 200 ? "public, s-maxage=300, stale-while-revalidate=3600" : "no-store",
    },
  });
}

export const onRequestGet = async (context?: { env?: { ENABLE_IBJA_PUBLIC_FEED?: string } }) => {
  return jsonRes({
    ok: true,
    forex: { status: "direct", source: "ExchangeRate-API", rates: null },
    lastUpdated: new Date().toISOString(),
    bullion: {
      status: context?.env?.ENABLE_IBJA_PUBLIC_FEED === "true" ? "see_bullion_endpoint" : "disabled",
      source: "IBJA (India Bullion and Jewellers Association)",
    },
  });
};
