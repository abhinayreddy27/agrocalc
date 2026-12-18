import type { Config } from "@netlify/functions";
import { getOptionalDb } from "./_lib/db.mts";
import {
  fetchPublicIbjaWebsite,
  getConfiguredBullionProvider,
  getKolkataNow,
  isIbjaConfigured,
  isPublicBullionFallbackAllowed,
  normalizeIbjaPayload,
} from "./_lib/ibja.mts";
import { jsonResponse } from "./_lib/http.mts";

interface BullionRow {
  id: number;
  metal: "gold" | "silver";
  purity: "999" | "995" | "916" | "750" | "585";
  rate: string | number;
  unit: "10g" | "1kg";
  session: "AM" | "PM";
  rate_date: string;
  published_at: string;
  fetched_at: string;
  source: string;
  verified: boolean;
}

const RANGE_DAYS: Record<string, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "6m": 183,
  "1y": 365,
};

export default async (req: Request) => {
  if (req.method !== "GET") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  const url = new URL(req.url);
  const path = url.pathname;
  const allowLiveFallback = url.searchParams.get("live") === "1";
  const kolkata = getKolkataNow();
  const db = getOptionalDb();
  const configured = isIbjaConfigured();

  // /api/bullion/latest
  if (path === "/api/bullion/latest") {
    const provider = getConfiguredBullionProvider();
    if ((!db || !configured) && allowLiveFallback && isPublicBullionFallbackAllowed()) {
      try {
        const pub = await fetchPublicIbjaWebsite();
        if (pub.todayRows.length > 0) {
          const enriched = pub.todayRows.map((r, idx) => {
            const prevSame = pub.prevMap[`${r.metal}:${r.purity}:${r.session}`];
            const prevFallback =
              pub.prevMap[`${r.metal}:${r.purity}:PM`] ?? pub.prevMap[`${r.metal}:${r.purity}:AM`];
            const prev = prevSame ?? prevFallback ?? null;
            const previousRate = prev ? prev.rate : null;
            const previousDate = prev ? prev.date : null;
            const diff = previousRate !== null ? Math.round((r.rate - previousRate) * 100) / 100 : null;
            const diffPct =
              previousRate && diff !== null ? Math.round((diff / previousRate) * 10000) / 100 : null;
            return {
              id: idx + 1,
              metal: r.metal,
              purity: r.purity,
              rate: r.rate,
              unit: r.unit,
              session: r.session,
              rateDate: r.rateDate,
              publishedAt: r.publishedAt,
              fetchedAt: r.publishedAt,
              source: provider.configured ? provider.name : "Reference Benchmark Feed",
              verified: true,
              provenance: pub.rateDate !== kolkata.dateStr ? "cached" : "reference",
              previousRate,
              previousDate,
              dailyDiff: diff,
              dailyDiffPct: diffPct,
            };
          });
          const isPreserved = pub.rateDate !== kolkata.dateStr;
          return jsonResponse(
            {
              ok: true,
              status: isPreserved ? "preserved_last_verified" : "verified",
              provenance: isPreserved ? "cached" : "reference",
              ibjaConfigured: provider.configured,
              dbConnected: false,
              timezone: "Asia/Kolkata",
              kolkataDate: kolkata.dateStr,
              rateDate: pub.rateDate,
              activeSession: pub.activeSession,
              isWeekend: pub.isWeekend,
              isHoliday: pub.isHoliday,
              isMarketClosed: pub.isMarketClosed,
              holidayType: pub.holidayType,
              lastPublishedAt: enriched[0]?.publishedAt || new Date().toISOString(),
              lastFetchedAt: new Date().toISOString(),
              source: provider.configured ? provider.name : "Reference Benchmark Feed",
              rates: enriched,
            },
            200,
            { "Netlify-CDN-Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" }
          );
        }
      } catch {}
    }

    if (!db) {
      return jsonResponse({
        ok: false,
        status: configured ? "db_unattached" : "unconfigured",
        provenance: "unavailable",
        ibjaConfigured: configured,
        dbConnected: false,
        timezone: "Asia/Kolkata",
        kolkataDate: kolkata.dateStr,
        isMarketClosed: kolkata.isMarketClosed,
        source: configured ? provider.name : "Manual Quote / Configured Licensed Provider",
        rates: [],
        message: configured
          ? "Database (NETLIFY_DB_URL) is not attached in this environment."
          : "Licensed bullion provider credentials (BULLION_PROVIDER_URL, BULLION_API_KEY) are not configured. No placeholder amounts shown.",
      });
    }

    try {
      const latestDates = await db.sql<{ rate_date: string }>`
        SELECT DISTINCT rate_date::text AS rate_date
        FROM bullion_rates
        WHERE verified = TRUE
        ORDER BY rate_date DESC
        LIMIT 2
      `;

      if (latestDates.length === 0) {
        return jsonResponse({
          ok: false,
          status: configured ? "awaiting_sync" : "unconfigured",
          provenance: "unavailable",
          ibjaConfigured: configured,
          dbConnected: true,
          timezone: "Asia/Kolkata",
          kolkataDate: kolkata.dateStr,
          isMarketClosed: kolkata.isMarketClosed,
          source: configured ? provider.name : "Manual Quote / Configured Licensed Provider",
          rates: [],
          message: configured
            ? "Bullion provider credentials configured; run Admin Sync or wait for scheduled AM/PM fetch."
            : "Licensed bullion provider credentials (BULLION_PROVIDER_URL, BULLION_API_KEY) not configured yet. No placeholder rates shown.",
        });
      }

      const currentDate = latestDates[0].rate_date;
      const prevDate = latestDates[1]?.rate_date || null;

      const currentRows = (await db.sql`
        SELECT id, metal, purity, rate, unit, session, rate_date::text AS rate_date, published_at, fetched_at, source, verified
        FROM bullion_rates
        WHERE verified = TRUE AND rate_date = ${currentDate}::date
        ORDER BY metal ASC, purity DESC, session DESC
      `) as BullionRow[];

      const prevRows = prevDate
        ? ((await db.sql`
            SELECT metal, purity, rate, session, rate_date::text AS rate_date
            FROM bullion_rates
            WHERE verified = TRUE AND rate_date = ${prevDate}::date
          `) as BullionRow[])
        : [];

      const prevMap = new Map<string, number>();
      for (const p of prevRows) {
        prevMap.set(`${p.metal}:${p.purity}:${p.session}`, Number(p.rate));
      }

      const enriched = currentRows.map((r) => {
        const rateNum = Number(r.rate);
        const prevSameSession = prevMap.get(`${r.metal}:${r.purity}:${r.session}`);
        const prevFallback = prevMap.get(`${r.metal}:${r.purity}:PM`) ?? prevMap.get(`${r.metal}:${r.purity}:AM`);
        const previousRate = prevSameSession ?? prevFallback ?? null;
        const diff = previousRate !== null ? Math.round((rateNum - previousRate) * 100) / 100 : null;
        const diffPct = previousRate && diff !== null ? Math.round((diff / previousRate) * 10000) / 100 : null;

        return {
          id: r.id,
          metal: r.metal,
          purity: r.purity,
          rate: rateNum,
          unit: r.unit,
          session: r.session,
          rateDate: r.rate_date,
          publishedAt: r.published_at,
          fetchedAt: r.fetched_at,
          source: r.source,
          verified: r.verified,
          previousRate,
          previousDate: prevDate,
          dailyDiff: diff,
          dailyDiffPct: diffPct,
        };
      });

      const latestPub = enriched.reduce(
        (acc, r) => (r.publishedAt > acc ? r.publishedAt : acc),
        enriched[0]?.publishedAt || ""
      );
      const latestFetch = enriched.reduce(
        (acc, r) => (r.fetchedAt > acc ? r.fetchedAt : acc),
        enriched[0]?.fetchedAt || ""
      );
      const activeSession = enriched.some((r) => r.session === "PM") ? "PM" : "AM";
      const isWeekdayHoliday =
        !kolkata.isWeekend && (kolkata.isHoliday || (currentDate < kolkata.dateStr && kolkata.hour >= 13));
      const isPreMarket = !kolkata.isWeekend && !isWeekdayHoliday && currentDate < kolkata.dateStr;
      const holidayType = kolkata.isWeekend
        ? "weekend"
        : isWeekdayHoliday
          ? "holiday"
          : isPreMarket
            ? "pre_market"
            : null;

      return jsonResponse(
        {
          ok: true,
          status: currentDate === kolkata.dateStr ? "verified" : "preserved_last_verified",
          ibjaConfigured: configured,
          dbConnected: true,
          timezone: "Asia/Kolkata",
          kolkataDate: kolkata.dateStr,
          rateDate: currentDate,
          activeSession,
          isWeekend: kolkata.isWeekend,
          isHoliday: kolkata.isWeekend || isWeekdayHoliday,
          isMarketClosed: kolkata.isMarketClosed || currentDate < kolkata.dateStr,
          holidayType,
          lastPublishedAt: latestPub,
          lastFetchedAt: latestFetch,
          source: "IBJA (India Bullion and Jewellers Association)",
          rates: enriched,
        },
        200,
        { "Netlify-CDN-Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" }
      );
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          status: "error",
          error: err instanceof Error ? err.message : "Database query failed",
          rates: [],
        },
        500
      );
    }
  }

  // /api/bullion/history
  if (path === "/api/bullion/history") {
    const range = url.searchParams.get("range") || "30d";
    const days = RANGE_DAYS[range] || 30;
    const metal = url.searchParams.get("metal") === "silver" ? "silver" : "gold";
    const purityParam = url.searchParams.get("purity") || (metal === "silver" ? "999" : "916");
    const purity = ["999", "995", "916", "750", "585"].includes(purityParam) ? purityParam : "999";
    const sessionParam = (url.searchParams.get("session") || "ALL").toUpperCase();

    if ((!db || !configured) && allowLiveFallback) {
      try {
        const pub = await fetchPublicIbjaWebsite();
        const sinceDate = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
        const filtered = pub.historyRecords.filter(
          (r) =>
            r.metal === metal &&
            r.purity === purity &&
            r.rateDate >= sinceDate &&
            (sessionParam === "ALL" || r.session === sessionParam)
        );
        return jsonResponse(
          {
            ok: true,
            status: filtered.length ? "verified" : "empty",
            filters: { range, days, metal, purity, session: sessionParam },
            timezone: "Asia/Kolkata",
            source: "IBJA (India Bullion and Jewellers Association)",
            records: filtered.map((r) => ({
              rateDate: r.rateDate,
              session: r.session,
              rate: r.rate,
              unit: r.unit,
              publishedAt: r.publishedAt,
              verified: r.verified,
            })),
          },
          200,
          {
            "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
            "Netlify-Vary": "query=range|metal|purity|session|live",
          }
        );
      } catch {}
    }

    if (!db) {
      return jsonResponse({
        ok: false,
        status: configured ? "db_unattached" : "unconfigured",
        ibjaConfigured: configured,
        records: [],
        message: "Historical IBJA rates require PostgreSQL (@netlify/database) and verified IBJA records.",
      });
    }

    try {
      const sinceDate = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
      const rows = (sessionParam === "AM" || sessionParam === "PM"
        ? await db.sql`
            SELECT rate_date::text AS rate_date, session, rate, unit, published_at, source, verified
            FROM bullion_rates
            WHERE verified = TRUE
              AND metal = ${metal}
              AND purity = ${purity}
              AND session = ${sessionParam}
              AND rate_date >= ${sinceDate}::date
            ORDER BY rate_date ASC, session ASC
          `
        : await db.sql`
            SELECT rate_date::text AS rate_date, session, rate, unit, published_at, source, verified
            FROM bullion_rates
            WHERE verified = TRUE
              AND metal = ${metal}
              AND purity = ${purity}
              AND rate_date >= ${sinceDate}::date
            ORDER BY rate_date ASC, session ASC
          `) as BullionRow[];

      return jsonResponse(
        {
          ok: true,
          status: rows.length ? "verified" : "empty",
          filters: { range, days, metal, purity, session: sessionParam },
          timezone: "Asia/Kolkata",
          source: "IBJA (India Bullion and Jewellers Association)",
          records: rows.map((r) => ({
            rateDate: r.rate_date,
            session: r.session,
            rate: Number(r.rate),
            unit: r.unit,
            publishedAt: r.published_at,
            verified: r.verified,
          })),
        },
        200,
        {
          "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
          "Netlify-Vary": "query=range|metal|purity|session",
        }
      );
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          status: "error",
          error: err instanceof Error ? err.message : "History query failed",
          records: [],
        },
        500
      );
    }
  }

  return jsonResponse({ ok: false, error: "Not found" }, 404);
};

export const config: Config = {
  path: ["/api/bullion/latest", "/api/bullion/history"],
  method: ["GET"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 60,
  },
};
