import { fetchPublicIbjaWebsite } from "../../../netlify/functions/_lib/ibja.mts";

const RANGE_DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90, "6m": 183, "1y": 365 };

export const onRequestGet = async (context: { request: Request; env?: { ENABLE_IBJA_PUBLIC_FEED?: string } }) => {
  if (context.env?.ENABLE_IBJA_PUBLIC_FEED !== "true") {
    return Response.json({ ok: false, status: "disabled", records: [], message: "Live bullion history is unavailable." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
  const url = new URL(context.request.url);
  const range = url.searchParams.get("range") || "30d";
  const days = RANGE_DAYS[range] || 30;
  const metal = url.searchParams.get("metal") === "silver" ? "silver" : "gold";
  const purityParam = url.searchParams.get("purity") || (metal === "silver" ? "999" : "916");
  const purity = ["999", "995", "916", "750", "585"].includes(purityParam) ? purityParam : "999";
  const sessionParam = (url.searchParams.get("session") || "ALL").toUpperCase();

  try {
    const pub = await fetchPublicIbjaWebsite();
    const sinceDate = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
    const filtered = pub.historyRecords.filter(
      (r) => r.metal === metal && r.purity === purity && r.rateDate >= sinceDate && (sessionParam === "ALL" || r.session === sessionParam)
    );
    return new Response(
      JSON.stringify({
        ok: true,
        status: filtered.length ? "verified" : "empty",
        filters: { range, days, metal, purity, session: sessionParam },
        timezone: "Asia/Kolkata",
        source: "IBJA (India Bullion and Jewellers Association)",
        records: filtered.map((r) => ({ rateDate: r.rateDate, session: r.session, rate: r.rate, unit: r.unit, publishedAt: r.publishedAt, verified: true })),
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=1800, s-maxage=1800" } }
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, status: "unavailable", records: [], message: "Bullion history is temporarily unavailable." }),
      { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }
};
