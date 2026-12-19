import { readEnv } from "./http.mts";

export interface NormalizedBullionRow {
  metal: "gold" | "silver";
  purity: "999" | "995" | "916" | "750" | "585";
  rate: number;
  unit: "10g" | "1kg";
  session: "AM" | "PM";
  rateDate: string; // YYYY-MM-DD in Asia/Kolkata
  publishedAt: string; // ISO-8601
  source: string;
  verified: true;
}

export function getKolkataNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const weekday = get("weekday");
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const dateStr = `${year}-${month}-${day}`;

  const customHolidays = readEnv("IBJA_HOLIDAYS")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const isWeekend = weekday === "Sat" || weekday === "Sun";
  const isHoliday = customHolidays.includes(dateStr);

  return {
    dateStr,
    weekday,
    hour,
    minute,
    isWeekend,
    isHoliday,
    isMarketClosed: isWeekend || isHoliday,
  };
}

export function getConfiguredBullionProvider() {
  const url = readEnv("BULLION_PROVIDER_URL") || readEnv("IBJA_API_URL");
  const key = readEnv("BULLION_API_KEY") || readEnv("IBJA_API_KEY");
  const name = readEnv("BULLION_PROVIDER_NAME") || "Configured Bullion Provider";
  const authHeader = readEnv("BULLION_AUTH_HEADER") || readEnv("IBJA_AUTH_HEADER") || "x-api-key";
  const authScheme = readEnv("BULLION_AUTH_SCHEME") || readEnv("IBJA_AUTH_SCHEME") || "";
  return { url, key, name, authHeader, authScheme, configured: Boolean(url && key) };
}

export function isIbjaConfigured(): boolean {
  return getConfiguredBullionProvider().configured;
}

export function isPublicBullionFallbackAllowed(): boolean {
  return readEnv("ALLOW_PUBLIC_BULLION_FALLBACK") === "1";
}

function toPositiveNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const cleaned = typeof val === "string" ? val.replace(/[,₹\s]/g, "") : val;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

function normalizeRateDate(rawDate: unknown, fallbackDate: string): string {
  if (!rawDate) return fallbackDate;
  const str = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  // Support DD-MM-YYYY or DD/MM/YYYY from Indian financial APIs
  const dmy = str.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(parsed);
  }
  return fallbackDate;
}

/**
 * Normalizes bullion API JSON responses into strict validated records.
 * Supports:
 *  1. Documented IBJA JSON blueprint: { status, date, rates: { gold_999: { am_price, pm_price }, ... } }
 *  2. Flat/array IBJA formats: [{ date/RateDate, session/Type, gold_999/Gold999, ... }]
 * Never invents or interpolates missing purities or sessions.
 */
export function normalizeIbjaPayload(raw: unknown, now = new Date()): NormalizedBullionRow[] {
  if (!raw || typeof raw !== "object") return [];
  const kolkata = getKolkataNow(now);
  const rows: NormalizedBullionRow[] = [];
  const source = "IBJA (India Bullion and Jewellers Association)";

  const pushIfValid = (
    metal: "gold" | "silver",
    purity: "999" | "995" | "916" | "750" | "585",
    val: unknown,
    session: "AM" | "PM",
    rateDate: string,
    publishedAt: string
  ) => {
    const rate = toPositiveNumber(val);
    if (rate === null) return;
    rows.push({
      metal,
      purity,
      rate,
      unit: metal === "silver" ? "1kg" : "10g",
      session,
      rateDate,
      publishedAt,
      source,
      verified: true,
    });
  };

  const payload = raw as Record<string, unknown>;
  const rootDate = normalizeRateDate(payload.date || payload.rate_date || payload.RateDate, kolkata.dateStr);
  const rootPublishedAt =
    typeof payload.published_at === "string" && !isNaN(Date.parse(payload.published_at))
      ? new Date(payload.published_at).toISOString()
      : now.toISOString();

  // Shape 1: { status, date, rates: { gold_999: { am_price, pm_price }, ... } }
  if (payload.rates && typeof payload.rates === "object" && !Array.isArray(payload.rates)) {
    const ratesObj = payload.rates as Record<string, Record<string, unknown>>;
    const specs: Array<{ key: string; metal: "gold" | "silver"; purity: "999" | "995" | "916" | "750" | "585" }> = [
      { key: "gold_999", metal: "gold", purity: "999" },
      { key: "gold_995", metal: "gold", purity: "995" },
      { key: "gold_916", metal: "gold", purity: "916" },
      { key: "gold_750", metal: "gold", purity: "750" },
      { key: "gold_585", metal: "gold", purity: "585" },
      { key: "silver_999", metal: "silver", purity: "999" },
    ];
    for (const s of specs) {
      const entry = ratesObj[s.key];
      if (!entry || typeof entry !== "object") continue;
      pushIfValid(s.metal, s.purity, entry.am_price ?? entry.AM ?? entry.am, "AM", rootDate, rootPublishedAt);
      pushIfValid(s.metal, s.purity, entry.pm_price ?? entry.PM ?? entry.pm, "PM", rootDate, rootPublishedAt);
    }
  }

  // Shape 2: Array of session records or nested data array
  const arr = Array.isArray(raw)
    ? raw
    : Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(payload.rates)
        ? payload.rates
        : null;

  if (arr) {
    for (const item of arr as Array<Record<string, unknown>>) {
      if (!item || typeof item !== "object") continue;
      const d = normalizeRateDate(item.rate_date || item.date || item.RateDate, rootDate);
      const sessRaw = String(item.session || item.Session || item.type || item.Type || "").toUpperCase();
      const session: "AM" | "PM" | null = sessRaw.includes("PM") ? "PM" : sessRaw.includes("AM") ? "AM" : null;
      if (!session) continue;

      const pubAt =
        typeof item.published_at === "string" && !isNaN(Date.parse(item.published_at))
          ? new Date(item.published_at).toISOString()
          : rootPublishedAt;

      pushIfValid("gold", "999", item.gold_999 ?? item.Gold999 ?? item["999"], session, d, pubAt);
      pushIfValid("gold", "995", item.gold_995 ?? item.Gold995 ?? item["995"], session, d, pubAt);
      pushIfValid("gold", "916", item.gold_916 ?? item.Gold916 ?? item["916"], session, d, pubAt);
      pushIfValid("gold", "750", item.gold_750 ?? item.Gold750 ?? item["750"], session, d, pubAt);
      pushIfValid("gold", "585", item.gold_585 ?? item.Gold585 ?? item["585"], session, d, pubAt);
      pushIfValid("silver", "999", item.silver_999 ?? item.Silver999 ?? item.silver, session, d, pubAt);
    }
  }

  // Deduplicate within batch by (metal, purity, session, rateDate)
  const deduped = new Map<string, NormalizedBullionRow>();
  for (const r of rows) {
    deduped.set(`${r.metal}:${r.purity}:${r.session}:${r.rateDate}`, r);
  }
  return Array.from(deduped.values());
}

export async function syncIbjaRates(
  db: { sql: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]> } | null,
  triggerType: "scheduled" | "manual" | "on_demand"
) {
  const kolkata = getKolkataNow();
  const provider = getConfiguredBullionProvider();
  const apiUrl = provider.url;
  const apiKey = provider.key;
  const authHeader = provider.authHeader;
  const authScheme = provider.authScheme;

  const logAttempt = async (ok: boolean, statusCode: number | null, upserted: number, message: string) => {
    if (!db) return;
    try {
      await db.sql`
        INSERT INTO bullion_fetch_logs (trigger_type, ok, status_code, records_upserted, is_holiday_or_weekend, message)
        VALUES (${triggerType}, ${ok}, ${statusCode}, ${upserted}, ${kolkata.isMarketClosed}, ${message.slice(0, 300)})
      `;
    } catch {}
  };

  if (!apiUrl || !apiKey) {
    if (!isPublicBullionFallbackAllowed()) {
      const msg = "Licensed bullion provider API is not configured (ALLOW_PUBLIC_BULLION_FALLBACK is disabled).";
      await logAttempt(false, 200, 0, msg);
      return {
        ok: false,
        status: "unconfigured" as const,
        isMarketClosed: kolkata.isMarketClosed,
        kolkataDate: kolkata.dateStr,
        upserted: 0,
        message: msg,
      };
    }
    try {
      const publicData = await fetchPublicIbjaWebsite();
      const normalized = publicData.todayRows;
      if (normalized.length === 0) {
        const msg = kolkata.isMarketClosed
          ? `No IBJA publication on ${kolkata.weekday} / market holiday (${kolkata.dateStr}). Preserving last verified rates.`
          : "Public IBJA website contained no valid rate rows. Preserving last verified rates.";
        await logAttempt(true, 200, 0, msg);
        return {
          ok: true,
          status: kolkata.isMarketClosed ? ("holiday_preserved" as const) : ("empty_preserved" as const),
          isMarketClosed: kolkata.isMarketClosed,
          upserted: 0,
          message: msg,
        };
      }

      let upserted = 0;
      if (db) {
        for (const r of normalized) {
          await db.sql`
            INSERT INTO bullion_rates (metal, purity, rate, unit, session, rate_date, published_at, fetched_at, source, verified)
            VALUES (${r.metal}, ${r.purity}, ${r.rate}, ${r.unit}, ${r.session}, ${r.rateDate}::date, ${r.publishedAt}::timestamptz, NOW(), ${r.source}, TRUE)
            ON CONFLICT (metal, purity, session, rate_date) DO UPDATE SET
              rate = EXCLUDED.rate,
              published_at = EXCLUDED.published_at,
              fetched_at = NOW(),
              source = EXCLUDED.source
            WHERE bullion_rates.source = EXCLUDED.source
          `;
          upserted++;
        }
      }

      const msg = `Synced ${normalized.length} published bullion reference rates for ${normalized[0].rateDate}.`;
      await logAttempt(true, 200, upserted, msg);
      return {
        ok: true,
        status: "verified" as const,
        isMarketClosed: kolkata.isMarketClosed,
        upserted,
        records: normalized,
        message: msg,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to fetch public ibjarates.com";
      await logAttempt(false, 502, 0, msg);
      return {
        ok: false,
        status: "upstream_error" as const,
        isMarketClosed: kolkata.isMarketClosed,
        kolkataDate: kolkata.dateStr,
        upserted: 0,
        message: msg,
      };
    }
  }

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    headers[authHeader] = authScheme ? `${authScheme} ${apiKey}` : apiKey;

    const res = await fetch(apiUrl, { headers });
    if (!res.ok) {
      const msg = `IBJA upstream returned HTTP ${res.status}`;
      await logAttempt(false, res.status, 0, msg);
      return {
        ok: false,
        status: "upstream_error" as const,
        statusCode: res.status,
        isMarketClosed: kolkata.isMarketClosed,
        upserted: 0,
        message: `${msg}. Last verified rates preserved.`,
      };
    }

    const payload = await res.json();
    const normalized = normalizeIbjaPayload(payload);

    if (normalized.length === 0) {
      const msg = kolkata.isMarketClosed
        ? `No IBJA publication on ${kolkata.weekday} / market holiday (${kolkata.dateStr}). Preserving last verified rates.`
        : "IBJA response contained no valid verified rate rows. Preserving last verified rates.";
      await logAttempt(true, res.status, 0, msg);
      return {
        ok: true,
        status: kolkata.isMarketClosed ? ("holiday_preserved" as const) : ("empty_preserved" as const),
        isMarketClosed: kolkata.isMarketClosed,
        upserted: 0,
        message: msg,
      };
    }

    let upserted = 0;
    if (db) {
      for (const r of normalized) {
        await db.sql`
          INSERT INTO bullion_rates (metal, purity, rate, unit, session, rate_date, published_at, fetched_at, source, verified)
          VALUES (${r.metal}, ${r.purity}, ${r.rate}, ${r.unit}, ${r.session}, ${r.rateDate}::date, ${r.publishedAt}::timestamptz, NOW(), ${r.source}, TRUE)
          ON CONFLICT (metal, purity, session, rate_date) DO UPDATE SET
            rate = EXCLUDED.rate,
            published_at = EXCLUDED.published_at,
            fetched_at = NOW(),
            source = EXCLUDED.source
          WHERE bullion_rates.source = EXCLUDED.source
        `;
        upserted++;
      }
    }

    const msg = `Synced ${upserted} published bullion rate rows for ${normalized[0].rateDate}.`;
    await logAttempt(true, res.status, upserted, msg);
    return {
      ok: true,
      status: "verified" as const,
      isMarketClosed: kolkata.isMarketClosed,
      upserted,
      records: normalized,
      message: msg,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error reaching IBJA API";
    await logAttempt(false, 502, 0, msg);
    return {
      ok: false,
      status: "error" as const,
      isMarketClosed: kolkata.isMarketClosed,
      upserted: 0,
      message: `${msg}. Last verified rates preserved.`,
    };
  }
}

export interface PublicIbjaHistoryRecord {
  metal: "gold" | "silver";
  purity: "999" | "995" | "916" | "750" | "585";
  rateDate: string;
  session: "AM" | "PM";
  rate: number;
  unit: "10g" | "1kg";
  publishedAt: string;
  verified: true;
}

export interface PublicIbjaWebsiteData {
  rateDate: string;
  kolkataDate: string;
  activeSession: "AM" | "PM";
  isWeekend: boolean;
  isHoliday: boolean;
  isMarketClosed: boolean;
  holidayType: "weekend" | "holiday" | "pre_market" | null;
  todayRows: NormalizedBullionRow[];
  historyRecords: PublicIbjaHistoryRecord[];
  prevMap: Record<string, { rate: number; date: string }>;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function parseTableTab(html: string, tabId: string, session: "AM" | "PM", source: string): PublicIbjaHistoryRecord[] {
  const tabRe = new RegExp(`<div[^>]*id=["']${tabId}["'][^>]*>([\\s\\S]*?)<\\/div>`, "i");
  const tabMatch = html.match(tabRe);
  if (!tabMatch) return [];

  const tbodyMatch = tabMatch[1].match(/<tbody>([\s\S]*?)<\/tbody>/i);
  const bodyHtml = tbodyMatch ? tbodyMatch[1] : tabMatch[1];
  const out: PublicIbjaHistoryRecord[] = [];
  const purities: Array<{ idx: number; metal: "gold" | "silver"; purity: "999" | "995" | "916" | "750" | "585"; unit: "10g" | "1kg" }> = [
    { idx: 1, metal: "gold", purity: "999", unit: "10g" },
    { idx: 2, metal: "gold", purity: "995", unit: "10g" },
    { idx: 3, metal: "gold", purity: "916", unit: "10g" },
    { idx: 4, metal: "gold", purity: "750", unit: "10g" },
    { idx: 5, metal: "gold", purity: "585", unit: "10g" },
    { idx: 6, metal: "silver", purity: "999", unit: "1kg" },
  ];

  for (const rowMatch of bodyHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells: string[] = [];
    for (const cell of rowMatch[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)) {
      cells.push(cell[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
    }
    if (cells.length < 7) continue;
    const rateDate = normalizeRateDate(cells[0], "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rateDate)) continue;
    for (const p of purities) {
      const val = toPositiveNumber(cells[p.idx]);
      if (val === null) continue;
      out.push({
        metal: p.metal,
        purity: p.purity,
        rateDate,
        session,
        rate: val,
        unit: p.unit,
        publishedAt: `${rateDate}T${session === "AM" ? "06:30:00" : "11:30:00"}.000Z`,
        verified: true,
      });
    }
  }
  return out;
}

export function parseIbjaWebsiteHtml(html: string, now = new Date()): PublicIbjaWebsiteData {
  const kolkata = getKolkataNow(now);
  const source = "IBJA (India Bullion and Jewellers Association)";
  const publishedAt = now.toISOString();

  const extractSpan = (id: string): number | null => {
    const m = html.match(new RegExp(`id=["']${id}["'][^>]*>([^<]*)<`, "i"));
    return m ? toPositiveNumber(m[1]) : null;
  };

  const specs: Array<{ metal: "gold" | "silver"; purity: "999" | "995" | "916" | "750" | "585"; spanId: string; unit: "10g" | "1kg" }> = [
    { metal: "gold", purity: "999", spanId: "Gold999", unit: "10g" },
    { metal: "gold", purity: "995", spanId: "Gold995", unit: "10g" },
    { metal: "gold", purity: "916", spanId: "Gold916", unit: "10g" },
    { metal: "gold", purity: "750", spanId: "Gold750", unit: "10g" },
    { metal: "gold", purity: "585", spanId: "Gold585", unit: "10g" },
    { metal: "silver", purity: "999", spanId: "Silver999", unit: "1kg" },
  ];

  const todayRows: NormalizedBullionRow[] = [];
  for (const s of specs) {
    const am = extractSpan(`lbl${s.spanId}_AM`);
    const pm = extractSpan(`lbl${s.spanId}_PM`);
    if (am !== null) {
      todayRows.push({
        metal: s.metal,
        purity: s.purity,
        rate: am,
        unit: s.unit,
        session: "AM",
        rateDate: kolkata.dateStr,
        publishedAt,
        source,
        verified: true,
      });
    }
    if (pm !== null) {
      todayRows.push({
        metal: s.metal,
        purity: s.purity,
        rate: pm,
        unit: s.unit,
        session: "PM",
        rateDate: kolkata.dateStr,
        publishedAt,
        source,
        verified: true,
      });
    }
  }

  const amHist = parseTableTab(html, "tab-am", "AM", source);
  const pmHist = parseTableTab(html, "tab-pm", "PM", source);

  // On weekends/holidays (or pre-market before 12:30 IST), ibjarates.com leaves today's AM/PM spans blank
  // and continues displaying the previous trading day's published rates in #tab-am / #tab-pm.
  let effectiveDate = kolkata.dateStr;
  if (todayRows.length === 0 && (amHist.length > 0 || pmHist.length > 0)) {
    const latestHistDate = [...pmHist, ...amHist].reduce(
      (maxD, r) => (r.rateDate > maxD ? r.rateDate : maxD),
      ""
    );
    if (latestHistDate) {
      effectiveDate = latestHistDate;
      for (const r of [...amHist, ...pmHist]) {
        if (r.rateDate !== latestHistDate) continue;
        todayRows.push({
          metal: r.metal,
          purity: r.purity,
          rate: r.rate,
          unit: r.unit,
          session: r.session,
          rateDate: r.rateDate,
          publishedAt: r.publishedAt,
          source,
          verified: true,
        });
      }
    }
  }

  const historyRecords: PublicIbjaHistoryRecord[] = [...amHist, ...pmHist];

  // Parse #HdnGold and #HdnSilver chart JSON for longer multi-month history
  const parseHiddenChart = (id: string, metal: "gold" | "silver") => {
    const m = html.match(new RegExp(`id=["']${id}["'][^>]*value=["']([^"']*)["']`, "i"));
    if (!m) return;
    try {
      const parsed = JSON.parse(decodeEntities(m[1])) as {
        labels?: string[];
        purity999?: Array<number | string>;
        purity916?: Array<number | string>;
      };
      const labels = parsed.labels || [];
      for (let i = 0; i < labels.length; i++) {
        const rateDate = normalizeRateDate(labels[i], "");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rateDate)) continue;
        const p999 = toPositiveNumber(parsed.purity999?.[i]);
        if (p999 !== null) {
          historyRecords.push({
            metal,
            purity: "999",
            rateDate,
            session: "PM",
            rate: p999,
            unit: metal === "silver" ? "1kg" : "10g",
            publishedAt: `${rateDate}T11:30:00.000Z`,
            verified: true,
          });
        }
        if (metal === "gold") {
          const p916 = toPositiveNumber(parsed.purity916?.[i]);
          if (p916 !== null) {
            historyRecords.push({
              metal: "gold",
              purity: "916",
              rateDate,
              session: "PM",
              rate: p916,
              unit: "10g",
              publishedAt: `${rateDate}T11:30:00.000Z`,
              verified: true,
            });
          }
        }
      }
    } catch {}
  };

  parseHiddenChart("HdnGold", "gold");
  parseHiddenChart("HdnSilver", "silver");

  // Deduplicate historyRecords by metal:purity:session:rateDate
  const histDedup = new Map<string, PublicIbjaHistoryRecord>();
  for (const r of historyRecords) {
    histDedup.set(`${r.metal}:${r.purity}:${r.session}:${r.rateDate}`, r);
  }

  const prevMap: Record<string, { rate: number; date: string }> = {};
  for (const r of [...amHist, ...pmHist]) {
    if (r.rateDate >= effectiveDate) continue;
    const key = `${r.metal}:${r.purity}:${r.session}`;
    if (!prevMap[key] || r.rateDate > prevMap[key].date) {
      prevMap[key] = { rate: r.rate, date: r.rateDate };
    }
  }

  const isWeekend = kolkata.isWeekend;
  const isIbjaHoliday =
    kolkata.isHoliday || (!isWeekend && effectiveDate < kolkata.dateStr && kolkata.hour >= 13);
  const isPreMarket = !isWeekend && !isIbjaHoliday && effectiveDate < kolkata.dateStr;
  const holidayType: "weekend" | "holiday" | "pre_market" | null = isWeekend
    ? "weekend"
    : isIbjaHoliday
      ? "holiday"
      : isPreMarket
        ? "pre_market"
        : null;

  const activeSession: "AM" | "PM" = todayRows.some((r) => r.session === "PM") ? "PM" : "AM";
  return {
    rateDate: effectiveDate,
    kolkataDate: kolkata.dateStr,
    activeSession,
    isWeekend,
    isHoliday: isWeekend || isIbjaHoliday,
    isMarketClosed: isWeekend || isIbjaHoliday || isPreMarket,
    holidayType,
    todayRows,
    historyRecords: Array.from(histDedup.values()).sort((a, b) =>
      a.rateDate === b.rateDate ? a.session.localeCompare(b.session) : a.rateDate.localeCompare(b.rateDate)
    ),
    prevMap,
  };
}

export async function fetchPublicIbjaWebsite(now = new Date()): Promise<PublicIbjaWebsiteData> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch("https://www.ibjarates.com/", {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`ibjarates.com returned HTTP ${res.status}`);
    }
    const html = await res.text();
    return parseIbjaWebsiteHtml(html, now);
  } finally {
    clearTimeout(timeout);
  }
}

const TROY_OZ_IN_GRAMS = 31.1034768;
// India Union Budget FY24-25 statutory import duty factor on gold & silver (5% BCD + 1% AIDC = 6%)
const INDIA_CUSTOMS_DUTY_FACTOR = 1.06;

export interface SpotBullionResult {
  ok: boolean;
  rateDate: string;
  publishedAt: string;
  source: string;
  usdInr: number;
  xauUsd: number;
  xagUsd: number | null;
  indiaCustomsDutyPct: number;
  rates: Array<{
    id: number;
    metal: "gold" | "silver";
    purity: "999" | "995" | "916" | "750" | "585";
    rate: number;
    rawSpotRate: number;
    indiaLandedRate: number;
    indiaRetailEstRate: number;
    unit: "10g" | "1kg";
    session: "SPOT";
    rateDate: string;
    publishedAt: string;
    fetchedAt: string;
    source: string;
    verified: boolean;
    provenance: "indicative";
  }>;
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number, retries = 0): Promise<Response | null> {
  for (let i = 0; i <= retries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
      if (res.ok) return res;
    } catch {
      // Retry on transient timeout/network error when retries remain
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function fetchSpotBullionReference(now = new Date()): Promise<SpotBullionResult | null> {
  if (readEnv("DISABLE_SPOT_FALLBACK") === "1") return null;
  const kolkata = getKolkataNow(now);
  try {
    const [auRes, agRes, fxRes] = await Promise.all([
      fetchJsonWithTimeout("https://api.gold-api.com/price/XAU", 7000, 1),
      fetchJsonWithTimeout("https://api.gold-api.com/price/XAG", 6500, 1),
      fetchJsonWithTimeout("https://open.er-api.com/v6/latest/USD", 7000, 1),
    ]);
    if (!auRes || !auRes.ok || !fxRes || !fxRes.ok) return null;
    const au = (await auRes.json()) as { price?: number; updatedAt?: string };
    const fx = (await fxRes.json()) as { rates?: { INR?: number } };
    const ag = agRes && agRes.ok ? ((await agRes.json()) as { price?: number }) : null;

    const xauUsd = Number(au?.price);
    const usdInr = Number(fx?.rates?.INR);
    const xagUsd = ag && Number.isFinite(Number(ag.price)) && Number(ag.price) > 0 ? Number(ag.price) : null;
    if (!Number.isFinite(xauUsd) || xauUsd <= 0 || !Number.isFinite(usdInr) || usdInr <= 0) return null;

    const publishedAt =
      typeof au?.updatedAt === "string" && !isNaN(Date.parse(au.updatedAt))
        ? new Date(au.updatedAt).toISOString()
        : now.toISOString();
    const fetchedAt = now.toISOString();
    const goldPerGramPure = (xauUsd / TROY_OZ_IN_GRAMS) * usdInr;
    const source = "Gold-API.com (Intl. Spot) + ExchangeRate-API (USD/INR)";
    const round2 = (n: number) => Math.round(n * 100) / 100;
    const makeGoldRow = (id: number, purity: "999" | "995" | "916" | "750" | "585", ratio: number) => {
      const rawSpotRate = round2(goldPerGramPure * 10 * ratio);
      const indiaLandedRate = round2(rawSpotRate * INDIA_CUSTOMS_DUTY_FACTOR);
      const indiaRetailEstRate = round2(indiaLandedRate * 1.03);
      return {
        id,
        metal: "gold" as const,
        purity,
        rate: rawSpotRate,
        rawSpotRate,
        indiaLandedRate,
        indiaRetailEstRate,
        unit: "10g" as const,
        session: "SPOT" as const,
        rateDate: kolkata.dateStr,
        publishedAt,
        fetchedAt,
        source,
        verified: true,
        provenance: "indicative" as const,
      };
    };

    const rates: SpotBullionResult["rates"] = [
      makeGoldRow(1, "999", 1),
      makeGoldRow(2, "995", 995 / 999),
      makeGoldRow(3, "916", 916 / 999),
      makeGoldRow(4, "750", 750 / 999),
      makeGoldRow(5, "585", 585 / 999),
    ];
    if (xagUsd !== null) {
      const silverPerKg = ((xagUsd / TROY_OZ_IN_GRAMS) * usdInr) * 1000;
      const rawSpotRate = round2(silverPerKg);
      const indiaLandedRate = round2(rawSpotRate * INDIA_CUSTOMS_DUTY_FACTOR);
      const indiaRetailEstRate = round2(indiaLandedRate * 1.03);
      rates.push({
        id: 6,
        metal: "silver",
        purity: "999",
        rate: rawSpotRate,
        rawSpotRate,
        indiaLandedRate,
        indiaRetailEstRate,
        unit: "1kg",
        session: "SPOT",
        rateDate: kolkata.dateStr,
        publishedAt,
        fetchedAt,
        source,
        verified: true,
        provenance: "indicative",
      });
    }
    return {
      ok: true,
      rateDate: kolkata.dateStr,
      publishedAt,
      source,
      usdInr,
      xauUsd,
      xagUsd,
      indiaCustomsDutyPct: 6,
      rates,
    };
  } catch {
    return null;
  }
}
