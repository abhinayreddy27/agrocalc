import type { Config } from "@netlify/functions";
import { getCachedOrFetch, logApiHealth } from "./_lib/db.mts";
import { jsonResponse, readEnv, sanitizeText } from "./_lib/http.mts";

function buildAgriAdvisory(rainMm: number, rainProbPct: number, windKmh: number, tempMax: number, humidity: number) {
  const alerts: string[] = [];
  if (rainMm >= 35) {
    alerts.push("Heavy rain expected: cover harvested paddy/chilli heaps with tarpaulins and open field drainage channels.");
  } else if (rainMm >= 5 || rainProbPct >= 60) {
    alerts.push("Rain likely today: pause foliar spraying and avoid urea top-dressing before rain.");
  }
  if (windKmh >= 20) {
    alerts.push("High wind speed: avoid pesticide spraying to prevent chemical drift.");
  }
  if (tempMax >= 38) {
    alerts.push("High heat stress: schedule irrigation in early morning or evening to cut evaporation.");
  }
  if (humidity >= 80 && tempMax >= 22) {
    alerts.push("High humidity alert: monitor paddy blast, chilli anthracnose & fungal leaf spots.");
  }
  if (!alerts.length) {
    alerts.push("Favourable field weather for routine spraying, intercultural operations, and grain drying.");
  }
  return alerts;
}

function pickBestIndianGeoResult(results: Array<Record<string, unknown>>, query: string) {
  if (!Array.isArray(results) || results.length === 0) return null;
  const qNorm = query.trim().toLowerCase();
  const rankMap: Record<string, number> = { PPLC: 5, PPLA: 4, PPLA2: 3, PPLA3: 2, PPL: 1 };
  const scored = results.map((r) => {
    const name = String(r.name || "").toLowerCase();
    const admin1 = String(r.admin1 || "").toLowerCase();
    let score = (rankMap[String(r.feature_code || "")] || 0) * 100;
    if (name === qNorm) score += 500;
    else if (name.startsWith(qNorm)) score += 200;
    if (admin1 === "telangana" || admin1 === "andhra pradesh") score += 120;
    score += Math.min(200, Math.log10(Math.max(10, Number(r.population || 0))) * 30);
    return { r, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].r;
}

export default async (req: Request) => {
  if (req.method !== "GET") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  const url = new URL(req.url);
  const query = sanitizeText(url.searchParams.get("q") || url.searchParams.get("village") || "Suryapet", 80);
  const latParam = url.searchParams.get("lat");
  const lonParam = url.searchParams.get("lon");

  const start = Date.now();
  try {
    let location: { name: string; district: string; state: string; country: string; lat: number; lon: number };

    if (latParam && lonParam && Number.isFinite(Number(latParam)) && Number.isFinite(Number(lonParam))) {
      location = {
        name: query || "Selected Coordinates",
        district: "",
        state: "India",
        country: "India",
        lat: Number(latParam),
        lon: Number(lonParam),
      };
    } else {
      const geo = await getCachedOrFetch(`geo:${query.toLowerCase()}`, 86400, "open-meteo-geocoding", async () => {
        const gUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json&countryCode=IN`;
        const gRes = await fetch(gUrl);
        if (!gRes.ok) throw new Error(`Geocoding HTTP ${gRes.status}`);
        const gData = await gRes.json();
        const first = pickBestIndianGeoResult(gData.results || [], query);
        if (!first) return null;
        return {
          name: String(first.name || query),
          district: String(first.admin2 || ""),
          state: String(first.admin1 || "India"),
          country: String(first.country || "India"),
          lat: Number(first.latitude),
          lon: Number(first.longitude),
        };
      });

      if (!geo.data) {
        return jsonResponse(
          {
            ok: false,
            status: "not_found",
            error: `No village or town matched "${query}" in India. Try district or mandal name (e.g., Suryapet, Warangal, Nalgonda).`,
          },
          404
        );
      }
      location = geo.data;
    }

    const wxKey = `wx:v2:${location.lat.toFixed(2)},${location.lon.toFixed(2)}`;
    const wx = await getCachedOrFetch(wxKey, 900, "open-meteo", async () => {
      const wUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,wind_speed_10m,wind_direction_10m,weather_code` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset` +
        `&timezone=Asia%2FKolkata&forecast_days=7`;
      const wRes = await fetch(wUrl);
      if (!wRes.ok) throw new Error(`Open-Meteo HTTP ${wRes.status}`);
      return wRes.json();
    });

    const cur = wx.data.current || {};
    const daily = wx.data.daily || {};
    const todayRain = Number((daily.precipitation_sum && daily.precipitation_sum[0]) || cur.rain || 0);
    const todayRainProb = Number((daily.precipitation_probability_max && daily.precipitation_probability_max[0]) || 0);
    const todayWind = Math.max(Number(cur.wind_speed_10m || 0), Number((daily.wind_speed_10m_max && daily.wind_speed_10m_max[0]) || 0));
    const todayTempMax = Number((daily.temperature_2m_max && daily.temperature_2m_max[0]) || cur.temperature_2m || 0);
    const curHumidity = Number(cur.relative_humidity_2m || 0);

    const imdApiKey = readEnv("IMD_API_KEY");
    const openWeatherKey = readEnv("OPENWEATHER_API_KEY");

    await logApiHealth("/api/weather", "open-meteo", 200, true, Date.now() - start, `OK (${location.name})`);

    return jsonResponse(
      {
        ok: true,
        status: wx.cached ? "cached" : "live",
        source: "Open-Meteo Forecast API (WMO / IMD-aligned meteorological model)",
        imdAddonConfigured: Boolean(imdApiKey),
        openWeatherConfigured: Boolean(openWeatherKey),
        lastUpdated: wx.fetchedAt,
        location,
        current: {
          tempC: cur.temperature_2m,
          feelsLikeC: cur.apparent_temperature ?? null,
          humidityPct: cur.relative_humidity_2m,
          rainMm: cur.rain ?? cur.precipitation ?? 0,
          windKmh: cur.wind_speed_10m,
          windDirDeg: cur.wind_direction_10m ?? null,
          weatherCode: cur.weather_code,
        },
        daily: (daily.time || []).map((date: string, i: number) => ({
          date,
          weatherCode: daily.weather_code?.[i] ?? null,
          tempMaxC: daily.temperature_2m_max?.[i] ?? null,
          tempMinC: daily.temperature_2m_min?.[i] ?? null,
          rainMm: daily.precipitation_sum?.[i] ?? 0,
          rainProbPct: daily.precipitation_probability_max?.[i] ?? null,
          windMaxKmh: daily.wind_speed_10m_max?.[i] ?? null,
          sunrise: daily.sunrise?.[i] ?? null,
          sunset: daily.sunset?.[i] ?? null,
        })),
        advisories: buildAgriAdvisory(todayRain, todayRainProb, todayWind, todayTempMax, curHumidity),
      },
      200,
      {
        "Netlify-CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=900",
        "Netlify-Vary": "query=q|village|lat|lon",
      }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Weather lookup failed";
    await logApiHealth("/api/weather", "open-meteo", 502, false, Date.now() - start, msg);
    return jsonResponse(
      {
        ok: false,
        status: "unavailable",
        source: "Open-Meteo Forecast API",
        error: `Live weather service temporarily unavailable (${msg}).`,
      },
      502
    );
  }
};

export const config: Config = {
  path: "/api/weather",
  method: ["GET"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 45,
  },
};
