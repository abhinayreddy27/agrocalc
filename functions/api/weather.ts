function jsonRes(body: unknown, status: number, privateLookup = false, retryAfter?: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": status === 200 && !privateLookup ? "public, max-age=300, s-maxage=300" : "no-store",
      ...(retryAfter ? { "Retry-After": retryAfter } : {}),
    },
  });
}

type Conditions = { text?: string };
type ForecastDay = {
  date?: string;
  day?: { maxtemp_c?: number; mintemp_c?: number; totalprecip_mm?: number; daily_chance_of_rain?: number; maxwind_kph?: number; condition?: Conditions };
};
type ProviderResponse = {
  location?: { name?: string; region?: string; country?: string; lat?: number; lon?: number };
  current?: { temp_c?: number; feelslike_c?: number; humidity?: number; precip_mm?: number; wind_kph?: number; wind_degree?: number; last_updated_epoch?: number; condition?: Conditions };
  forecast?: { forecastday?: ForecastDay[] };
  error?: { code?: number };
};

const source = "WeatherAPI.com";
const sourceUrl = "https://www.weatherapi.com/";
const measured = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;

export const onRequestGet = async (context: { request: Request; env?: { WEATHERAPI_KEY?: string }; waitUntil?: (promise: Promise<unknown>) => void }) => {
  const url = new URL(context.request.url);
  const query = (url.searchParams.get("q") || url.searchParams.get("village") || "Suryapet").trim().replace(/\s+/g, " ");
  const lang = url.searchParams.get("lang") === "te" ? "te" : "en";
  const lat = url.searchParams.get("lat");
  const lon = url.searchParams.get("lon");
  if (query.length > 80 || !query) {
    return jsonRes({ ok: false, status: "invalid", error: "Enter a place name of up to 80 characters." }, 400);
  }
  if ((lat !== null || lon !== null) && (!lat?.trim() || !lon?.trim()
    || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))
    || Math.abs(Number(lat)) > 90 || Math.abs(Number(lon)) > 180)) {
    return jsonRes({ ok: false, status: "invalid", error: "Enter valid latitude and longitude coordinates." }, 400);
  }

  const key = context.env?.WEATHERAPI_KEY?.trim();
  if (!key) return jsonRes({ ok: false, status: "unconfigured", error: "Live weather is unavailable on this deployment." }, 503);

  const privateLookup = lat !== null || lon !== null || !/^[\p{L}\p{M}][\p{L}\p{M} ,.-]*$/u.test(query);
  const lookup = lat !== null && lon !== null ? Number(lat) + "," + Number(lon) : query;
  const edgeCache = privateLookup ? undefined : (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;
  const cacheUrl = new URL("/api/weather", url.origin);
  cacheUrl.search = new URLSearchParams({ q: query.toLowerCase(), lang, version: "weather-1" }).toString();
  const cacheKey = new Request(cacheUrl);
  if (edgeCache) {
    const hit = await edgeCache.match(cacheKey).catch(() => undefined);
    if (hit) return hit;
  }
  const upstream = new URL("https://api.weatherapi.com/v1/forecast.json");
  upstream.search = new URLSearchParams({ key, q: lookup, days: "3", aqi: "no", alerts: "no", ...(lang === "te" ? { lang } : {}) }).toString();

  try {
    const response = await fetch(upstream, { signal: AbortSignal.timeout(5000) });
    const payload = await response.json().catch(() => null) as ProviderResponse | null;
    if (payload?.error?.code === 2007) {
      return jsonRes({ ok: false, status: "quota_exceeded", error: "The monthly weather quota has been reached." }, 429);
    }
    if (response.status === 429) {
      const delay = response.headers.get("Retry-After") || "";
      const retryAfter = /^\d{1,5}$/.test(delay) ? delay : "60";
      return jsonRes({ ok: false, status: "rate_limited", error: "Weather is receiving too many requests. Try again shortly." }, 429, false, retryAfter);
    }
    if (!payload) return jsonRes({ ok: false, status: "unavailable", error: "The weather provider is temporarily unavailable." }, 502);
    if (payload.error?.code === 1006) return jsonRes({ ok: false, status: "not_found", error: "No weather location matched that search." }, 404);
    const { current, location } = payload;
    if (!response.ok || !current || !location?.name || measured(current.temp_c) === null) {
      return jsonRes({ ok: false, status: "unavailable", error: "The weather provider is temporarily unavailable." }, 502);
    }
    const observation = measured(current.last_updated_epoch);
    const observationMs = observation === null ? null : observation * 1000;
    const result = jsonRes({
      ok: true, status: "live", source, sourceUrl, lang,
      lastUpdated: observationMs !== null && Math.abs(observationMs) <= 8.64e15 ? new Date(observationMs).toISOString() : null,
      location: { name: location.name, district: "", state: location.region || "", country: location.country || "", lat: measured(location.lat), lon: measured(location.lon) },
      current: {
        tempC: current.temp_c, feelsLikeC: measured(current.feelslike_c), humidityPct: measured(current.humidity),
        rainMm: measured(current.precip_mm), windKmh: measured(current.wind_kph), windDirDeg: measured(current.wind_degree),
        conditionText: typeof current.condition?.text === "string" ? current.condition.text : null,
      },
      daily: (Array.isArray(payload.forecast?.forecastday) ? payload.forecast.forecastday : []).slice(0, 3).filter((entry) => entry?.date && entry.day).map(({ date, day }) => ({
        date, tempMaxC: measured(day?.maxtemp_c), tempMinC: measured(day?.mintemp_c), rainMm: measured(day?.totalprecip_mm),
        rainProbPct: measured(day?.daily_chance_of_rain), windMaxKmh: measured(day?.maxwind_kph),
        conditionText: typeof day?.condition?.text === "string" ? day.condition.text : null,
      })),
      advisories: [],
    }, 200, privateLookup);
    if (edgeCache && context.waitUntil) {
      context.waitUntil(edgeCache.put(cacheKey, result.clone()).catch(() => {}));
    }
    return result;
  } catch {
    return jsonRes({ ok: false, status: "unavailable", error: "The weather provider is temporarily unavailable." }, 502);
  }
};
