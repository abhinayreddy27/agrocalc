import { fetchPublicIbjaWebsite, getKolkataNow } from "../../../netlify/functions/_lib/ibja.mts";

export const onRequestGet = async (context: { env?: { ENABLE_IBJA_PUBLIC_FEED?: string } } = {}) => {
  if (context.env?.ENABLE_IBJA_PUBLIC_FEED !== "true") {
    return Response.json({ ok: false, status: "disabled", rates: [], message: "Live bullion is unavailable. Enter a local quote in the jewellery calculator." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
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
        lastPublishedAt: enriched[0]?.publishedAt ?? null,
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
  } catch {
    return new Response(
      JSON.stringify({
        ok: false,
        status: "unavailable",
        source: "IBJA (India Bullion and Jewellers Association)",
        rates: [],
        message: "The bullion source is temporarily unavailable.",
      }),
      { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }
};
