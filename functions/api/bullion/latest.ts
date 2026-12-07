import { fetchPublicIbjaWebsite, getKolkataNow } from "../../../netlify/functions/_lib/ibja.mts";

export const onRequestGet = async () => {
  try {
    const kolkata = getKolkataNow();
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
        fetchedAt: r.publishedAt,
        source: r.source,
        verified: true,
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
        ibjaConfigured: true,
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
        source: "IBJA (India Bullion and Jewellers Association)",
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
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        status: "unavailable",
        source: "IBJA (India Bullion and Jewellers Association)",
        rates: [],
        message: err instanceof Error ? err.message : "Failed to reach ibjarates.com",
      }),
      { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }
};
