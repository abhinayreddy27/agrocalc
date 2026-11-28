import type { Config } from "@netlify/functions";
import { requireSession } from "./_lib/auth.mts";
import { getOptionalDb } from "./_lib/db.mts";
import { getKolkataNow, isIbjaConfigured, syncIbjaRates } from "./_lib/ibja.mts";
import { jsonResponse, sanitizeText } from "./_lib/http.mts";

export default async (req: Request) => {
  const session = requireSession(req, ["admin", "editor"]);
  if (!session) {
    return jsonResponse({ ok: false, error: "Unauthorized: Admin authentication required." }, 401);
  }

  const url = new URL(req.url);
  const path = url.pathname;
  const db = getOptionalDb();
  const kolkata = getKolkataNow();

  // 1. API Connection Status & Fetch Logs
  if (path === "/api/admin/bullion/status" && req.method === "GET") {
    let lastSuccess: unknown = null;
    let failedLogs: unknown[] = [];
    let recentLogs: unknown[] = [];
    let totalVerifiedCount = 0;

    if (db) {
      try {
        const succ = await db.sql`SELECT * FROM bullion_fetch_logs WHERE ok = TRUE ORDER BY fetched_at DESC LIMIT 1`;
        lastSuccess = succ[0] || null;
        failedLogs = await db.sql`SELECT * FROM bullion_fetch_logs WHERE ok = FALSE ORDER BY fetched_at DESC LIMIT 20`;
        recentLogs = await db.sql`SELECT * FROM bullion_fetch_logs ORDER BY fetched_at DESC LIMIT 25`;
        const cnt = await db.sql<{ count: string }>`SELECT COUNT(*)::text AS count FROM bullion_rates WHERE verified = TRUE`;
        totalVerifiedCount = Number(cnt[0]?.count || 0);
      } catch {}
    }

    return jsonResponse({
      ok: true,
      ibjaConfigured: isIbjaConfigured(),
      dbConnected: Boolean(db),
      timezone: "Asia/Kolkata",
      kolkataDate: kolkata.dateStr,
      isMarketClosed: kolkata.isMarketClosed,
      totalVerifiedCount,
      lastSuccessfulFetch: lastSuccess,
      failedRequests: failedLogs,
      recentFetchLogs: recentLogs,
    });
  }

  // 2. Authorized Manual IBJA Synchronization
  if (path === "/api/admin/bullion/sync" && req.method === "POST") {
    const result = await syncIbjaRates(db, "manual");
    return jsonResponse(result, result.ok ? 200 : result.status === "unconfigured" ? 503 : 502);
  }

  // 3. Audit Historical Rates & Corrections Trail
  if (path === "/api/admin/bullion/audit" && req.method === "GET") {
    if (!db) {
      return jsonResponse({ ok: false, error: "Database not attached.", rates: [], corrections: [] }, 503);
    }
    try {
      const rates = await db.sql`
        SELECT id, metal, purity, rate, unit, session, rate_date::text AS rate_date, published_at, fetched_at, source, verified
        FROM bullion_rates
        ORDER BY rate_date DESC, session DESC, metal ASC, purity DESC
        LIMIT 120
      `;
      const corrections = await db.sql`
        SELECT * FROM bullion_audit_log ORDER BY corrected_at DESC LIMIT 50
      `;
      return jsonResponse({ ok: true, rates, corrections });
    } catch (err) {
      return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "Audit query failed" }, 500);
    }
  }

  // 4. Auditable Rate Correction (Strict Admin Role + Mandatory Reason + Transaction)
  if (path === "/api/admin/bullion/correct" && req.method === "POST") {
    if (session.role !== "admin") {
      return jsonResponse({ ok: false, error: "Forbidden: Only admin role can submit rate corrections." }, 403);
    }
    if (!db) {
      return jsonResponse({ ok: false, error: "Database not attached." }, 503);
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400);
    }

    const metal = body.metal === "silver" ? "silver" : "gold";
    const purity = ["999", "995", "916", "750", "585"].includes(String(body.purity)) ? String(body.purity) : "";
    const sess = String(body.session || "").toUpperCase();
    const rateDate = sanitizeText(body.rateDate, 20);
    const newRate = Number(body.newRate);
    const reason = sanitizeText(body.reason, 400);

    if (!purity || (sess !== "AM" && sess !== "PM") || !/^\d{4}-\d{2}-\d{2}$/.test(rateDate)) {
      return jsonResponse({ ok: false, error: "Valid metal, purity, session (AM/PM), and rateDate (YYYY-MM-DD) required." }, 400);
    }
    if (!Number.isFinite(newRate) || newRate <= 0) {
      return jsonResponse({ ok: false, error: "newRate must be a positive number." }, 400);
    }
    if (reason.length < 8) {
      return jsonResponse({ ok: false, error: "Audit reason (minimum 8 characters) is mandatory." }, 400);
    }

    const unit = metal === "silver" ? "1kg" : "10g";
    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query(
        `SELECT id, rate FROM bullion_rates WHERE metal = $1 AND purity = $2 AND session = $3 AND rate_date = $4::date LIMIT 1`,
        [metal, purity, sess, rateDate]
      );
      const oldRate = existing.rows[0] ? Number(existing.rows[0].rate) : null;
      let rateId: number;

      if (existing.rows[0]) {
        rateId = existing.rows[0].id;
        await client.query(
          `UPDATE bullion_rates SET rate = $1, source = $2, fetched_at = NOW(), verified = TRUE WHERE id = $3`,
          [newRate, `IBJA Official API (Admin Audited)`, rateId]
        );
      } else {
        const ins = await client.query(
          `INSERT INTO bullion_rates (metal, purity, rate, unit, session, rate_date, published_at, fetched_at, source, verified)
           VALUES ($1, $2, $3, $4, $5, $6::date, NOW(), NOW(), $7, TRUE)
           RETURNING id`,
          [metal, purity, newRate, unit, sess, rateDate, `IBJA Official API (Admin Audited)`]
        );
        rateId = ins.rows[0].id;
      }

      await client.query(
        `INSERT INTO bullion_audit_log (bullion_rate_id, metal, purity, session, rate_date, old_rate, new_rate, reason, corrected_by)
         VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9)`,
        [rateId, metal, purity, sess, rateDate, oldRate, newRate, reason, `${session.sub} (${session.role})`]
      );
      await client.query("COMMIT");

      return jsonResponse({ ok: true, id: rateId, oldRate, newRate, reason });
    } catch (err) {
      await client.query("ROLLBACK");
      return jsonResponse({ ok: false, error: err instanceof Error ? err.message : "Correction failed" }, 500);
    } finally {
      client.release();
    }
  }

  return jsonResponse({ ok: false, error: "Not found" }, 404);
};

export const config: Config = {
  path: [
    "/api/admin/bullion/status",
    "/api/admin/bullion/sync",
    "/api/admin/bullion/audit",
    "/api/admin/bullion/correct",
  ],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 30,
  },
};
