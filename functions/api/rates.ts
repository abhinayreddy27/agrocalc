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
  let forex: Record<string, unknown> = { status: "unavailable", source: "open.er-api.com", rates: null };
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { rates?: Record<string, number>; time_last_update_unix?: number };
    if (!data?.rates?.INR) throw new Error("Missing INR rate");
    forex = {
      status: "live",
      source: "open.er-api.com (ExchangeRate-API)",
      rates: data.rates,
      sourceUpdatedAt: typeof data.time_last_update_unix === "number" && Number.isFinite(data.time_last_update_unix)
        && Math.abs(data.time_last_update_unix) <= 8.64e12 ? new Date(data.time_last_update_unix * 1000).toISOString() : null,
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    forex = {
      status: "error",
      source: "open.er-api.com",
      error: "Exchange rate provider unavailable.",
      rates: null,
    };
  }

  return jsonRes({
    ok: forex.status === "live",
    lastUpdated: new Date().toISOString(),
    forex,
    bullion: {
      status: context?.env?.ENABLE_IBJA_PUBLIC_FEED === "true" ? "see_bullion_endpoint" : "disabled",
      source: "IBJA (India Bullion and Jewellers Association)",
    },
  });
};
