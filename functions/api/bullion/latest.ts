import {
  fetchPublicIbjaWebsite,
  fetchSpotBullionReference,
  getConfiguredBullionProvider,
  getKolkataNow,
  isPublicBullionFallbackAllowed,
  normalizeIbjaPayload,
} from "../../../netlify/functions/_lib/ibja.mts";

export const onRequestGet = async (context: { request: Request }) => {
  const url = new URL(context.request.url);
  const allowLive = url.searchParams.get("live") === "1";
  const kolkata = getKolkataNow();
  const provider = getConfiguredBullionProvider();

  // 1. Licensed Commercial Bullion Provider (AM/PM published feed)
  if (provider.configured) {
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      headers[provider.authHeader] = provider.authScheme ? `${provider.authScheme} ${provider.key}` : provider.key;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(provider.url, { headers, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const payload = await res.json();
        const rows = normalizeIbjaPayload(payload);
        if (rows.length > 0) {
          const rateDate = rows[0].rateDate;
          const activeSession = rows.some((r) => r.session === "PM") ? "PM" : "AM";
          const isPreserved = rateDate !== kolkata.dateStr;
          return new Response(
            JSON.stringify({
              ok: true,
              status: isPreserved ? "preserved_last_verified" : "verified",
              provenance: isPreserved ? "cached" : "published",
              rateType: "benchmark",
              ibjaConfigured: true,
              providerConfigured: true,
              timezone: "Asia/Kolkata",
              kolkataDate: kolkata.dateStr,
              rateDate,
              activeSession,
              isWeekend: kolkata.isWeekend,
              isHoliday: kolkata.isHoliday,
              isMarketClosed: kolkata.isMarketClosed || isPreserved,
              holidayType: kolkata.isWeekend ? "weekend" : kolkata.isHoliday ? "holiday" : null,
              lastPublishedAt: rows[0].publishedAt,
              lastFetchedAt: new Date().toISOString(),
              source: provider.name,
              disclaimer: "AgroCalc is an independent calculator platform and is not affiliated with or endorsed by IBJA.",
              rates: rows.map((r, idx) => ({
                id: idx + 1,
                metal: r.metal,
                purity: r.purity,
                rate: r.rate,
                unit: r.unit,
                session: r.session,
                rateDate: r.rateDate,
                publishedAt: r.publishedAt,
                fetchedAt: new Date().toISOString(),
                source: provider.name,
                verified: true,
                provenance: isPreserved ? "cached" : "published",
              })),
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "public, s-maxage=300, stale-while-revalidate=1800",
              },
            }
          );
        }
      }
    } catch {}
  }

  // 2. Explicit permissioned public HTML fallback (disabled by default)
  if (allowLive && isPublicBullionFallbackAllowed()) {
    try {
      const pub = await fetchPublicIbjaWebsite();
      const enriched = pub.todayRows.map((r, idx) => {
        const prevSame = pub.prevMap[`${r.metal}:${r.purity}:${r.session}`];
        const prevFallback = pub.prevMap[`${r.metal}:${r.purity}:PM`] ?? pub.prevMap[`${r.metal}:${r.purity}:AM`];
        const prev = prevSame ?? prevFallback ?? null;
        const previousRate = prev ? prev.rate : null;
        const previousDate = prev ? prev.date : null;
        const diff = previousRate !== null ? Math.round((r.rate - previousRate) * 100) / 100 : null;
        const diffPct = previousRate && diff !== null ? Math.round((diff / previousRate) * 10000) / 100 : null;
        return {
          id: idx + 1,
          metal: r.metal,
          purity: r.purity,
          rate: r.rate,
          unit: r.unit,
          session: r.session,
          rateDate: r.rateDate,
          publishedAt: r.publishedAt,
          fetchedAt: new Date().toISOString(),
          source: "Reference Benchmark Feed",
          verified: true,
          provenance: pub.rateDate !== kolkata.dateStr ? "cached" : "reference",
          previousRate,
          previousDate,
          dailyDiff: diff,
          dailyDiffPct: diffPct,
        };
      });

      const isPreserved = pub.rateDate !== kolkata.dateStr;
      return new Response(
        JSON.stringify({
          ok: enriched.length > 0,
          status: isPreserved ? "preserved_last_verified" : "verified",
          provenance: isPreserved ? "cached" : "reference",
          rateType: "benchmark",
          ibjaConfigured: false,
          providerConfigured: false,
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
          source: "Reference Benchmark Feed (Indicative)",
          disclaimer: "AgroCalc is an independent calculator platform and is not affiliated with or endorsed by IBJA.",
          rates: enriched,
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
          },
        }
      );
    } catch {}
  }

  // 3. Automatic Free Commercial International Spot Reference (Gold-API.com XAU/XAG + ExchangeRate-API USD/INR)
  if (allowLive) {
    const spot = await fetchSpotBullionReference();
    if (spot && spot.ok && spot.rates.length > 0) {
      const hasSilver = spot.rates.some((r) => r.metal === "silver");
      return new Response(
        JSON.stringify({
          ok: true,
          status: "spot_indicative",
          provenance: "indicative",
          rateType: "spot_reference",
          ibjaConfigured: false,
          providerConfigured: true,
          timezone: "Asia/Kolkata",
          kolkataDate: kolkata.dateStr,
          rateDate: spot.rateDate,
          activeSession: "SPOT",
          isWeekend: false,
          isHoliday: false,
          isMarketClosed: false,
          indiaMarketClosed: kolkata.isMarketClosed,
          indiaCustomsDutyPct: spot.indiaCustomsDutyPct,
          lastPublishedAt: spot.publishedAt,
          lastFetchedAt: new Date().toISOString(),
          source: spot.source,
          disclaimer:
            "Est. India landed rates apply India's 6% customs duty on Gold-API.com international spot converted via USD/INR (excl. 3% GST & local dealer making charges). Raw spot is shown in details. AgroCalc is independent and not affiliated with IBJA.",
          rates: spot.rates,
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": hasSilver ? "public, s-maxage=900, stale-while-revalidate=3600" : "public, s-maxage=60, stale-while-revalidate=300",
          },
        }
      );
    }
  }

  return new Response(
    JSON.stringify({
      ok: false,
      status: "unavailable",
      provenance: "unavailable",
      ibjaConfigured: provider.configured,
      providerConfigured: provider.configured,
      timezone: "Asia/Kolkata",
      kolkataDate: kolkata.dateStr,
      isWeekend: kolkata.isWeekend,
      isHoliday: kolkata.isHoliday,
      isMarketClosed: kolkata.isMarketClosed,
      holidayType: kolkata.isWeekend ? "weekend" : kolkata.isHoliday ? "holiday" : null,
      source: provider.configured ? provider.name : "Manual Quote / Configured Licensed Provider",
      disclaimer: "AgroCalc is an independent calculator platform. No endorsement or affiliation with IBJA is implied.",
      rates: [],
      message: "Live bullion feeds are unreachable right now. Enter your local jeweller quote manually below.",
    }),
    { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }
  );
};
