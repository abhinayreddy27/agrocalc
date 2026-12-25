import { getConfiguredBullionProvider } from "../../netlify/functions/_lib/ibja.mts";

function jsonRes(body: unknown, status = 200, cacheControl = "public, s-maxage=300, stale-while-revalidate=3600") {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": status === 200 ? cacheControl : "no-store",
    },
  });
}

async function fetchWithRetry(url: string, timeoutMs = 7000, retries = 1): Promise<Response> {
  let lastErr: unknown = null;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (res.status >= 500 && i < retries) continue;
      return res;
    } catch (err) {
      lastErr = err;
      if (i >= retries) throw lastErr;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Forex fetch failed");
}

export const onRequestGet = async () => {
  const bullionProvider = getConfiguredBullionProvider();
  const cacheKey = new Request("https://agrocalc.internal/cache/rates-forex-v1");
  let edgeCache: Cache | null = null;
  try {
    edgeCache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default || null;
  } catch {}

  let forex: Record<string, unknown> = { status: "unavailable", source: "open.er-api.com", rates: null };
  try {
    const res = await fetchWithRetry("https://open.er-api.com/v6/latest/USD", 7000, 1);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { rates?: Record<string, number>; time_last_update_utc?: string };
    if (!data?.rates?.INR) throw new Error("Missing INR rate");
    forex = {
      status: "live",
      source: "open.er-api.com (ExchangeRate-API)",
      rates: data.rates,
      providerUpdatedAt: data.time_last_update_utc || null,
      fetchedAt: new Date().toISOString(),
    };
    if (edgeCache) {
      try {
        await edgeCache.put(
          cacheKey,
          new Response(JSON.stringify(forex), {
            headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=43200" },
          })
        );
      } catch {}
    }
  } catch (err) {
    let cachedForex: Record<string, unknown> | null = null;
    if (edgeCache) {
      try {
        const hit = await edgeCache.match(cacheKey);
        if (hit) cachedForex = (await hit.json()) as Record<string, unknown>;
      } catch {}
    }
    if (cachedForex?.rates) {
      forex = { ...cachedForex, status: "cached", cached: true };
    } else {
      forex = {
        status: "error",
        source: "open.er-api.com",
        error: err instanceof Error ? err.message : "Forex error",
        rates: null,
      };
    }
  }

  return jsonRes(
    {
      ok: forex.status === "live" || forex.status === "cached",
      lastUpdated: (forex.fetchedAt as string) || new Date().toISOString(),
      forex,
      bullion: {
        status: bullionProvider.configured ? "configured" : "spot_reference_endpoint",
        providerConfigured: bullionProvider.configured,
        source: bullionProvider.configured ? bullionProvider.name : "Use /api/bullion/latest?live=1 for Spot Reference or Manual Quote",
      },
    },
    200,
    forex.status === "live" ? "public, s-maxage=300, stale-while-revalidate=3600" : "no-store"
  );
};
