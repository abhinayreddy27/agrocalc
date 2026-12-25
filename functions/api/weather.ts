function jsonRes(body: unknown, status = 200, cacheSec = 600) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": status === 200 ? `public, max-age=${cacheSec}, s-maxage=${cacheSec}` : "no-store",
    },
  });
}

async function fetchWithRetry(url: string, timeoutMs = 8000, retries = 1): Promise<Response> {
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
  throw lastErr instanceof Error ? lastErr : new Error("Weather fetch failed");
}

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

function pickBestIndianGeo(results: Array<Record<string, unknown>>, query: string) {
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

export const onRequestGet = async (context: { request: Request }) => {
  const url = new URL(context.request.url);
  const query = (url.searchParams.get("q") || url.searchParams.get("village") || "Suryapet").trim().slice(0, 80);
  const latParam = url.searchParams.get("lat");
  const lonParam = url.searchParams.get("lon");

  try {
    let location: { name: string; district: string; state: string; country: string; lat: number; lon: number };
    const latNum = latParam !== null ? Number(latParam) : NaN;
    const lonNum = lonParam !== null ? Number(lonParam) : NaN;
    if (latParam && lonParam && Number.isFinite(latNum) && Number.isFinite(lonNum) && Math.abs(latNum) <= 90 && Math.abs(lonNum) <= 180) {
      location = { name: query || "Selected Coordinates", district: "", state: "India", country: "India", lat: latNum, lon: lonNum };
    } else {
      const gRes = await fetchWithRetry(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json&countryCode=IN`,
        8000,
        1
      );
      if (!gRes.ok) throw new Error(`Geocoding HTTP ${gRes.status}`);
      const gData = (await gRes.json()) as { results?: Array<Record<string, unknown>> };
      const first = pickBestIndianGeo(gData.results || [], query);
      if (!first) {
        return jsonRes({ ok: false, status: "not_found", error: `No village or town matched "${query}" in India.` }, 404);
      }
      location = {
        name: String(first.name || query),
        district: String(first.admin2 || ""),
        state: String(first.admin1 || "India"),
        country: String(first.country || "India"),
        lat: Number(first.latitude),
        lon: Number(first.longitude),
      };
    }

    const wUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,wind_speed_10m,wind_direction_10m,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset` +
      `&timezone=Asia%2FKolkata&forecast_days=7`;
    const wRes = await fetchWithRetry(wUrl, 8500, 1);
    if (!wRes.ok) throw new Error(`Open-Meteo HTTP ${wRes.status}`);
    const wData = (await wRes.json()) as { current?: Record<string, number>; daily?: Record<string, unknown[]> };

    const cur = wData.current || {};
    const daily = wData.daily || {};
    const todayRain = Number((daily.precipitation_sum?.[0] as number) || cur.rain || 0);
    const todayProb = Number((daily.precipitation_probability_max?.[0] as number) || 0);
    const todayWind = Math.max(Number(cur.wind_speed_10m || 0), Number((daily.wind_speed_10m_max?.[0] as number) || 0));
    const todayTempMax = Number((daily.temperature_2m_max?.[0] as number) || cur.temperature_2m || 0);
    const curHumidity = Number(cur.relative_humidity_2m || 0);

    return jsonRes({
      ok: true,
      status: "live",
      source: "Open-Meteo Forecast API (WMO / IMD-aligned model)",
      lastUpdated: new Date().toISOString(),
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
      daily: ((daily.time as string[]) || []).map((date, i) => ({
        date,
        weatherCode: daily.weather_code?.[i] ?? null,
        tempMaxC: daily.temperature_2m_max?.[i] ?? null,
        tempMinC: daily.temperature_2m_min?.[i] ?? null,
        rainMm: daily.precipitation_sum?.[i] ?? 0,
        rainProbPct: daily.precipitation_probability_max?.[i] ?? null,
        windMaxKmh: daily.wind_speed_10m_max?.[i] ?? null,
      })),
      advisories: buildAgriAdvisory(todayRain, todayProb, todayWind, todayTempMax, curHumidity),
    });
  } catch (err) {
    return jsonRes({ ok: false, status: "unavailable", source: "Open-Meteo Forecast API", error: err instanceof Error ? err.message : "Weather lookup failed" }, 502);
  }
};
