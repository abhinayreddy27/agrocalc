function jsonRes(body: unknown, status = 200, cacheSec = 900) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": status === 200 ? `public, max-age=${cacheSec}, s-maxage=${cacheSec}` : "no-store",
    },
  });
}

export const onRequestGet = async () => {
  let forex: Record<string, unknown> = { status: "unavailable", source: "open.er-api.com", rates: null };
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { rates?: Record<string, number> };
    if (!data?.rates?.INR) throw new Error("Missing INR rate");
    forex = {
      status: "live",
      source: "open.er-api.com (ExchangeRate-API)",
      rates: data.rates,
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    forex = {
      status: "error",
      source: "open.er-api.com",
      error: err instanceof Error ? err.message : "Forex error",
      rates: null,
    };
  }

  return jsonRes({
    ok: forex.status === "live",
    lastUpdated: new Date().toISOString(),
    forex,
    bullion: {
      status: "ibja_direct",
      source: "IBJA (India Bullion and Jewellers Association)",
    },
  });
};
