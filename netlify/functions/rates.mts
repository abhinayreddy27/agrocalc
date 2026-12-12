import type { Config } from "@netlify/functions";
import { getCachedOrFetch, logApiHealth } from "./_lib/db.mts";
import { jsonResponse, readEnv } from "./_lib/http.mts";

export default async (req: Request) => {
  if (req.method !== "GET") {
    return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
  }

  const start = Date.now();
  const forex = { status: "direct", source: "ExchangeRate-API", rates: null };

  // Bullion: only return live rates if GOLDAPI_KEY or METALS_API_KEY is configured on server
  const goldApiKey = readEnv("GOLDAPI_KEY");
  let bullion: Record<string, unknown> = {
    status: "unconfigured",
    source: "GoldAPI / Metals API",
    note: "Use a manual quote until an approved GoldAPI account is enabled on the server.",
  };

  if (goldApiKey && readEnv("ENABLE_GOLDAPI_FEED") === "true") {
    try {
      const bStart = Date.now();
      const bRes = await getCachedOrFetch("bullion:INR", 900, "goldapi.io", async () => {
        const [auRes, agRes] = await Promise.all([
          fetch("https://www.goldapi.io/api/XAU/INR", { headers: { "x-access-token": goldApiKey } }),
          fetch("https://www.goldapi.io/api/XAG/INR", { headers: { "x-access-token": goldApiKey } }),
        ]);
        if (!auRes.ok) throw new Error(`GoldAPI XAU HTTP ${auRes.status}`);
        const au = await auRes.json();
        const ag = agRes.ok ? await agRes.json() : null;
        const gram24 = Number(au.price_gram_24k || (au.price ? au.price / 31.1035 : 0));
        if (!gram24) throw new Error("Missing 24K gram price");
        return {
          gold_24k_10g: Math.round(gram24 * 10),
          gold_22k_10g: Math.round((au.price_gram_22k || gram24 * 0.9166) * 10),
          gold_18k_10g: Math.round((au.price_gram_18k || gram24 * 0.75) * 10),
          silver_1kg: ag?.price_gram_24k ? Math.round(Number(ag.price_gram_24k) * 1000) : null,
        };
      });
      bullion = {
        status: "live",
        source: "GoldAPI.io (XAU/XAG INR Spot)",
        ...bRes.data,
        fetchedAt: bRes.fetchedAt,
      };
      await logApiHealth("/api/rates", "goldapi.io", 200, true, Date.now() - bStart, "OK");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Bullion fetch error";
      bullion = { status: "error", source: "GoldAPI.io", error: msg };
      await logApiHealth("/api/rates", "goldapi.io", 502, false, Date.now() - start, msg);
    }
  }

  const now = new Date();
  return jsonResponse(
    {
      ok: true,
      forex,
      bullion,
      lastUpdated: now.toISOString(),
      lastUpdatedFormatted: now.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
    200,
    {
      "Netlify-CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    }
  );
};

export const config: Config = {
  path: "/api/rates",
  method: ["GET"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 60,
  },
};
