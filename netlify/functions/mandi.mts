import type { Config } from "@netlify/functions";
import { getCachedOrFetch, logApiHealth } from "./_lib/db.mts";
import { jsonResponse, readEnv, sanitizeText } from "./_lib/http.mts";

// Official data.gov.in Agmarknet Current Daily Price of Various Commodities resource
const AGMARKNET_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const TG_MARKETING_URL = "http://183.82.5.184/tgmarketing/DailyArrivalsnPrices.aspx"; // NOSONAR: Govt of Telangana portal has no TLS/HTTPS endpoint

function formatIstDateDDMMYYYY(offsetDays = 0): string {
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

function parseTgMarketingTable(html: string, arrivalDate: string) {
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => m[0]);
  const dataTable = tables.find((t) => /Market Name/i.test(t) && /Commodity Name/i.test(t)) || "";
  if (!dataTable) return [];

  const records: Array<{
    state: string;
    district: string;
    market: string;
    commodity: string;
    variety: string;
    grade: string;
    arrivalDate: string;
    minPrice: number;
    maxPrice: number;
    modalPrice: number;
    arrivalsQtl?: number;
  }> = [];

  let lastMarket = "";
  const rowMatches = dataTable.matchAll(/<tr[\s\S]*?<\/tr>/gi);
  for (const rm of rowMatches) {
    const cells = [...rm[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) =>
      c[1].replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim()
    );
    if (cells.length === 0 || /Market Name/i.test(cells[0])) continue;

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
    const variety = cells[offset + 1] || "";
    const arrivals = Number((cells[offset + 2] || "0").replace(/,/g, "")) || 0;
    const maxPrice = Number((cells[offset + 3] || "0").replace(/,/g, "")) || 0;
    const minPrice = Number((cells[offset + 4] || "0").replace(/,/g, "")) || 0;
    const modalPrice = Number((cells[offset + 5] || "0").replace(/,/g, "")) || 0;
    const grade = cells[offset + 6] || "";

    if (!market || !commodity) continue;
    records.push({
      state: "Telangana",
      district: market,
      market,
      commodity,
      variety,
      grade,
      arrivalDate,
      minPrice,
      maxPrice,
      modalPrice,
      arrivalsQtl: arrivals,
    });
  }
  return records;
}

const COMMODITY_ALIASES: Record<string, string[]> = {
  mirchi: ["chilli", "chillies", "mirchi"],
  chilli: ["chilli", "chillies", "mirchi"],
  chillies: ["chilli", "chillies", "mirchi"],
  "red gram": ["red gram", "redgram", "tur", "arhar"],
  redgram: ["red gram", "redgram", "tur", "arhar"],
  tur: ["red gram", "redgram", "tur", "arhar"],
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

async function fetchTelanganaMarketingMandi(marketFilter: string, commodityFilter: string, limit: number) {
  const r1 = await fetch(TG_MARKETING_URL, { signal: AbortSignal.timeout(10000) });
  if (!r1.ok) throw new Error(`TG Marketing HTTP ${r1.status}`);
  const html1 = await r1.text();
  const vs = (html1.match(/id="__VIEWSTATE"\s+value="([^"]*)"/) || [])[1] || "";
  const vsg = (html1.match(/id="__VIEWSTATEGENERATOR"\s+value="([^"]*)"/) || [])[1] || "";
  const ev = (html1.match(/id="__EVENTVALIDATION"\s+value="([^"]*)"/) || [])[1] || "";
  const cookie = (r1.headers.get("set-cookie") || "").split(";")[0];

  for (let offset = 0; offset < 4; offset++) {
    const dt = formatIstDateDDMMYYYY(offset);
    const form = new URLSearchParams({
      __VIEWSTATE: vs,
      __VIEWSTATEGENERATOR: vsg,
      __EVENTVALIDATION: ev,
      "ctl00$ContentPlaceHolder1$txtDate": dt,
      "ctl00$ContentPlaceHolder1$btnShow": "Show",
    });

    const r2 = await fetch(TG_MARKETING_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: form.toString(),
      signal: AbortSignal.timeout(12000),
    });
    if (!r2.ok) continue;
    const html2 = await r2.text();
    const parsed = parseTgMarketingTable(html2, dt);
    if (parsed.length > 0) {
      const mQ = marketFilter.toLowerCase().trim();
      return parsed
        .filter((rec) => (!mQ || rec.market.toLowerCase().includes(mQ) || rec.district.toLowerCase().includes(mQ)) && matchesCommodity(rec.commodity, commodityFilter))
        .slice(0, limit);
    }
  }
  return [];
}

export default async (req: Request) => {
  if (req.method !== "GET") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  const url = new URL(req.url);
  const state = sanitizeText(url.searchParams.get("state") || "Telangana", 60);
  const district = sanitizeText(url.searchParams.get("district") || "", 60);
  const market = sanitizeText(url.searchParams.get("market") || "", 80);
  const commodity = sanitizeText(url.searchParams.get("commodity") || "", 60);
  const limit = Math.min(300, Math.max(10, Number(url.searchParams.get("limit") || 150)));

  const apiKey = readEnv("DATA_GOV_API_KEY");
  const start = Date.now();
  const cacheKey = `mandi:${state}:${district}:${market}:${commodity}:${limit}`.toLowerCase();

  // Official Telangana Agricultural Marketing Dept fallback (no API key needed)
  if (!apiKey && (!state || state.toLowerCase() === "telangana")) {
    try {
      const resObj = await getCachedOrFetch(`tg:${cacheKey}`, 1800, "tgmarketing", async () => {
        return fetchTelanganaMarketingMandi(market || district, commodity, limit);
      });
      await logApiHealth("/api/mandi", "tgmarketing", 200, true, Date.now() - start, `Returned ${resObj.data.length} TG records`);
      return jsonResponse(
        {
          ok: true,
          status: resObj.cached ? "cached" : "live",
          source: "Dept. of Agricultural Marketing, Govt. of Telangana (tgmarketing)",
          lastUpdated: resObj.fetchedAt,
          filters: { state: "Telangana", district, market, commodity },
          records: resObj.data,
        },
        200,
        {
          "Netlify-CDN-Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
          "Netlify-Vary": "query=state|district|market|commodity|limit",
        }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "TG Marketing fetch failed";
      await logApiHealth("/api/mandi", "tgmarketing", 502, false, Date.now() - start, msg);
      return jsonResponse(
        {
          ok: false,
          status: "unavailable",
          source: "Dept. of Agricultural Marketing, Govt. of Telangana (tgmarketing)",
          error: `Could not fetch live Telangana mandi prices (${msg}).`,
          records: [],
        },
        502
      );
    }
  }

  if (!apiKey) {
    return jsonResponse({
      ok: false,
      status: "unconfigured",
      source: "data.gov.in Agmarknet API",
      requiresEnv: ["DATA_GOV_API_KEY"],
      lastUpdated: null,
      records: [],
      message:
        "Live all-India Mandi API requires DATA_GOV_API_KEY configured on Netlify (Telangana state works directly via Govt. of Telangana Marketing portal).",
    });
  }

  try {
    const resObj = await getCachedOrFetch(cacheKey, 1800, "data.gov.in-agmarknet", async () => {
      const qs = new URLSearchParams({
        "api-key": apiKey,
        format: "json",
        limit: String(limit),
      });
      if (state && state !== "ALL") qs.set("filters[state]", state);
      if (district) qs.set("filters[district]", district);
      if (market) qs.set("filters[market]", market);
      if (commodity) qs.set("filters[commodity]", commodity);

      const endpoint = `https://api.data.gov.in/resource/${AGMARKNET_RESOURCE_ID}?${qs.toString()}`;
      const r = await fetch(endpoint);
      if (!r.ok) throw new Error(`Agmarknet HTTP ${r.status}`);
      const json = await r.json();
      const rawRecords = Array.isArray(json.records) ? json.records : [];
      return rawRecords.map((rec: Record<string, unknown>) => ({
        state: String(rec.state || ""),
        district: String(rec.district || ""),
        market: String(rec.market || ""),
        commodity: String(rec.commodity || ""),
        variety: String(rec.variety || ""),
        grade: String(rec.grade || ""),
        arrivalDate: String(rec.arrival_date || ""),
        minPrice: Number(rec.min_price || 0),
        maxPrice: Number(rec.max_price || 0),
        modalPrice: Number(rec.modal_price || 0),
      }));
    });

    await logApiHealth("/api/mandi", "data.gov.in", 200, true, Date.now() - start, `Returned ${resObj.data.length} records`);

    return jsonResponse(
      {
        ok: true,
        status: resObj.cached ? "cached" : "live",
        source: "Government of India Open Data (data.gov.in / Agmarknet)",
        lastUpdated: resObj.fetchedAt,
        filters: { state, district, market, commodity },
        records: resObj.data,
      },
      200,
      {
        "Netlify-CDN-Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
        "Netlify-Vary": "query=state|district|market|commodity|limit",
      }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Agmarknet fetch failed";
    await logApiHealth("/api/mandi", "data.gov.in", 502, false, Date.now() - start, msg);
    return jsonResponse(
      {
        ok: false,
        status: "unavailable",
        source: "Government of India Open Data (data.gov.in / Agmarknet)",
        error: `Could not fetch live mandi prices (${msg}).`,
        records: [],
      },
      502
    );
  }
};

export const config: Config = {
  path: "/api/mandi",
  method: ["GET"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 40,
  },
};
