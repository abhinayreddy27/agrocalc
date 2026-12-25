const TG_MARKETING_URL = "http://183.82.5.184/tgmarketing/DailyArrivalsnPrices.aspx"; // NOSONAR: Govt of Telangana portal has no TLS/HTTPS endpoint
const AGMARKNET_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";

const COMMODITY_ALIASES: Record<string, string[]> = {
  mirchi: ["chilli", "chillies", "mirchi"],
  chilli: ["chilli", "chillies", "mirchi"],
  chillies: ["chilli", "chillies", "mirchi"],
  "red gram": ["red gram", "redgram", "tur", "arhar", "kandi"],
  redgram: ["red gram", "redgram", "tur", "arhar", "kandi"],
  tur: ["red gram", "redgram", "tur", "arhar", "kandi"],
  paddy: ["paddy", "rice", "dhan"],
  cotton: ["cotton", "kapas"],
  groundnut: ["groundnut", "peanut"],
  turmeric: ["turmeric", "haldi"],
  maize: ["maize", "corn"],
};

function matchesCommodity(commodity: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = commodity.toLowerCase();
  if (hay.includes(q)) return true;
  const aliases = COMMODITY_ALIASES[q] || Object.entries(COMMODITY_ALIASES).find(([k]) => q.includes(k))?.[1];
  return aliases ? aliases.some((a) => hay.includes(a)) : false;
}

function formatIstDDMMYYYY(offsetDays = 0): string {
  const now = new Date(Date.now() - offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return `${get("day")}-${get("month")}-${get("year")}`;
}

function parseTgTable(html: string, arrivalDate: string) {
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => m[0]);
  const dataTable = tables.find((t) => /Market Name/i.test(t) && /Commodity Name/i.test(t)) || "";
  if (!dataTable) return [];
  const records: Array<Record<string, unknown>> = [];
  let lastMarket = "";
  for (const rm of dataTable.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const cells = [...rm[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) =>
      c[1].replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim()
    );
    if (!cells.length || /Market Name/i.test(cells[0])) continue;
    let market = lastMarket;
    let offset = 0;
    if (cells.length >= 8) {
      market = cells[0];
      lastMarket = market;
      offset = 1;
    } else if (cells.length === 7 && lastMarket) {
      offset = 0;
    } else {
      continue;
    }
    const commodity = cells[offset] || "";
    if (!market || !commodity) continue;
    records.push({
      state: "Telangana",
      district: market,
      market,
      commodity,
      variety: cells[offset + 1] || "",
      arrivalsQtl: Number((cells[offset + 2] || "0").replace(/,/g, "")) || 0,
      maxPrice: Number((cells[offset + 3] || "0").replace(/,/g, "")) || 0,
      minPrice: Number((cells[offset + 4] || "0").replace(/,/g, "")) || 0,
      modalPrice: Number((cells[offset + 5] || "0").replace(/,/g, "")) || 0,
      grade: cells[offset + 6] || "",
      arrivalDate,
    });
  }
  return records;
}

async function fetchWithRetry(url: string, init: RequestInit = {}, timeoutMs = 8500, retries = 2): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (res.status >= 500 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt >= retries) throw lastErr;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Mandi network timeout");
}

function getEdgeCache(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
    return c || null;
  } catch {
    return null;
  }
}

async function readStaleCache(cacheKeyUrl: string): Promise<Record<string, unknown> | null> {
  const cache = getEdgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(cacheKeyUrl));
    if (!hit) return null;
    const data = (await hit.json()) as Record<string, unknown>;
    if (data && Array.isArray(data.records) && data.records.length > 0) {
      return data;
    }
  } catch {}
  return null;
}

async function writeStaleCache(cacheKeyUrl: string, payload: Record<string, unknown>) {
  const cache = getEdgeCache();
  if (!cache) return;
  try {
    await cache.put(
      new Request(cacheKeyUrl),
      new Response(JSON.stringify(payload), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      })
    );
  } catch {}
}

async function fetchTelanganaMarketing(district: string, market: string, commodity: string, limit: number) {
  const browserHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9",
  };
  const r1 = await fetchWithRetry(TG_MARKETING_URL, { headers: browserHeaders }, 8000, 1);
  if (!r1.ok) throw new Error(`TG Marketing HTTP ${r1.status}`);
  const html1 = await r1.text();
  const vs = (html1.match(/id="__VIEWSTATE"\s+value="([^"]*)"/) || [])[1] || "";
  const vsg = (html1.match(/id="__VIEWSTATEGENERATOR"\s+value="([^"]*)"/) || [])[1] || "";
  const ev = (html1.match(/id="__EVENTVALIDATION"\s+value="([^"]*)"/) || [])[1] || "";
  const cookie = (r1.headers.get("set-cookie") || "").split(";")[0];

  let records: Array<Record<string, unknown>> = [];
  let arrivalDate = "";
  for (let offset = 0; offset < 5; offset++) {
    const dt = formatIstDDMMYYYY(offset);
    const form = new URLSearchParams({
      __VIEWSTATE: vs,
      __VIEWSTATEGENERATOR: vsg,
      __EVENTVALIDATION: ev,
      "ctl00$ContentPlaceHolder1$txtDate": dt,
      "ctl00$ContentPlaceHolder1$btnShow": "Show",
    });
    const r2 = await fetchWithRetry(
      TG_MARKETING_URL,
      {
        method: "POST",
        headers: {
          ...browserHeaders,
          Referer: TG_MARKETING_URL,
          Origin: "http://183.82.5.184", // NOSONAR: Matches HTTP-only Telangana Marketing portal origin
          "Content-Type": "application/x-www-form-urlencoded",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: form.toString(),
      },
      8500,
      1
    );
    if (!r2.ok) continue;
    const parsed = parseTgTable(await r2.text(), dt).filter(
      (rec) => Number.isFinite(Number(rec.modalPrice)) && Number(rec.modalPrice) > 0 && String(rec.market || "").trim() && String(rec.commodity || "").trim()
    );
    if (parsed.length > 0) {
      const mQ = (market || district).toLowerCase().trim();
      arrivalDate = dt;
      records = parsed
        .filter((rec) => (!mQ || String(rec.market).toLowerCase().includes(mQ)) && matchesCommodity(String(rec.commodity), commodity))
        .slice(0, limit);
      break;
    }
  }
  return {
    records,
    arrivalDate: arrivalDate || formatIstDDMMYYYY(0),
    source: "Dept. of Agricultural Marketing, Govt. of Telangana (tgmarketing)",
    sourceUrl: TG_MARKETING_URL,
  };
}

async function fetchAgmarknet(apiKey: string, state: string, district: string, market: string, commodity: string, limit: number) {
  const mapAgmarknetRows = (rawRows: Array<Record<string, unknown>>) =>
    rawRows
      .map((rec) => ({
        state: String(rec.state || "").trim(),
        district: String(rec.district || "").trim(),
        market: String(rec.market || "").trim(),
        commodity: String(rec.commodity || "").trim(),
        variety: String(rec.variety || "").trim(),
        grade: String(rec.grade || "").trim(),
        arrivalDate: String(rec.arrival_date || "").trim(),
        minPrice: Number(rec.min_price || 0),
        maxPrice: Number(rec.max_price || 0),
        modalPrice: Number(rec.modal_price || 0),
      }))
      .filter((rec) => rec.market && rec.commodity && Number.isFinite(rec.modalPrice) && rec.modalPrice > 0);

  const qs = new URLSearchParams({ "api-key": apiKey, format: "json", limit: String(limit) });
  if (state && state !== "ALL") qs.set("filters[state]", state);
  if (district) qs.set("filters[district]", district);
  if (market) qs.set("filters[market]", market);
  if (commodity) qs.set("filters[commodity]", commodity);
  const r = await fetchWithRetry(`https://api.data.gov.in/resource/${AGMARKNET_RESOURCE_ID}?${qs.toString()}`, {}, 8500, 1);
  if (!r.ok) throw new Error(`Agmarknet HTTP ${r.status}`);
  const json = (await r.json()) as { records?: Array<Record<string, unknown>> };
  let records = mapAgmarknetRows(json.records || []);

  if (records.length === 0 && (district || market || commodity)) {
    const broadQs = new URLSearchParams({ "api-key": apiKey, format: "json", limit: String(Math.max(limit, 250)) });
    if (state && state !== "ALL") broadQs.set("filters[state]", state);
    const rBroad = await fetchWithRetry(`https://api.data.gov.in/resource/${AGMARKNET_RESOURCE_ID}?${broadQs.toString()}`, {}, 8500, 1);
    if (rBroad.ok) {
      const broadJson = (await rBroad.json()) as { records?: Array<Record<string, unknown>> };
      const dQ = district.toLowerCase();
      const mQ = market.toLowerCase();
      records = mapAgmarknetRows(broadJson.records || [])
        .filter((rec) => (!dQ || rec.district.toLowerCase().includes(dQ) || rec.market.toLowerCase().includes(dQ)) && (!mQ || rec.market.toLowerCase().includes(mQ)) && matchesCommodity(rec.commodity, commodity))
        .slice(0, limit);
    }
  }
  return {
    records,
    arrivalDate: records[0]?.arrivalDate || "",
    source: "Government of India Open Data (data.gov.in / Agmarknet)",
    sourceUrl: "https://data.gov.in",
  };
}

export const onRequestGet = async (context: { request: Request; env: Record<string, string | undefined> }) => {
  const url = new URL(context.request.url);
  const state = (url.searchParams.get("state") || "Telangana").trim().slice(0, 60);
  const district = (url.searchParams.get("district") || "").trim().slice(0, 60);
  const market = (url.searchParams.get("market") || "").trim().slice(0, 80);
  const commodity = (url.searchParams.get("commodity") || "").trim().slice(0, 60);
  const limit = Math.min(300, Math.max(10, Number(url.searchParams.get("limit") || 150) || 150));
  const apiKey = (context.env?.DATA_GOV_API_KEY || "").trim();
  const isTelangana = !state || state.toLowerCase() === "telangana" || state.toLowerCase() === "all";
  const staleCacheKey = `https://agrocalc.internal/cache/mandi?state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}&market=${encodeURIComponent(market)}&commodity=${encodeURIComponent(commodity)}&limit=${limit}`;

  let lastErr: Error | null = null;

  // 1. Telangana primary: try tgmarketing first, fall back to data.gov.in if configured
  if (isTelangana) {
    try {
      const tg = await fetchTelanganaMarketing(district, market, commodity, limit);
      if (tg.records.length > 0 || !apiKey) {
        const payload = {
          ok: true,
          status: "live",
          source: tg.source,
          sourceUrl: tg.sourceUrl,
          arrivalDate: tg.arrivalDate,
          lastUpdated: new Date().toISOString(),
          records: tg.records,
        };
        if (tg.records.length > 0) await writeStaleCache(staleCacheKey, payload);
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=900, s-maxage=900" },
        });
      }
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error("TG Marketing unavailable");
    }
  }

  // 2. All-India or Telangana fallback via authorized data.gov.in Agmarknet API
  if (apiKey) {
    try {
      const ag = await fetchAgmarknet(apiKey, state, district, market, commodity, limit);
      const payload = {
        ok: true,
        status: "live",
        source: ag.source,
        sourceUrl: ag.sourceUrl,
        arrivalDate: ag.arrivalDate,
        lastUpdated: new Date().toISOString(),
        records: ag.records,
      };
      if (ag.records.length > 0) await writeStaleCache(staleCacheKey, payload);
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=900, s-maxage=900" },
      });
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error("Agmarknet unavailable");
    }
  }

  // 3. Edge Cache fallback (explicitly labeled status: "cached", preserving original lastUpdated)
  const stale = await readStaleCache(staleCacheKey);
  if (stale) {
    return new Response(
      JSON.stringify({
        ...stale,
        ok: true,
        status: "cached",
        cached: true,
        cacheServedAt: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=120" },
      }
    );
  }

  // 4. Honest unconfigured / unavailable response (never fabricates market prices)
  if (!apiKey && !isTelangana) {
    return new Response(
      JSON.stringify({
        ok: false,
        status: "unconfigured",
        source: "data.gov.in Agmarknet API",
        sourceUrl: "https://data.gov.in",
        records: [],
        message: `Live yard feed for ${state} requires DATA_GOV_API_KEY configuration. Select Telangana markets or view official CACP MSP reference rates below.`,
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }
    );
  }

  return new Response(
    JSON.stringify({
      ok: false,
      status: "unavailable",
      source: isTelangana ? "Dept. of Agricultural Marketing, Govt. of Telangana (tgmarketing)" : "Government of India Open Data (data.gov.in / Agmarknet)",
      error: lastErr ? lastErr.message : "Live mandi feed unreachable",
      message: "Live market yard service is temporarily unreachable or timed out. Retry shortly or check official CACP MSP reference rates below.",
      records: [],
    }),
    { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }
  );
};
