import type { Config } from "@netlify/functions";
import { getOptionalDb } from "./_lib/db.mts";
import { jsonResponse, sanitizeText } from "./_lib/http.mts";

export default async (req: Request) => {
  const db = getOptionalDb();
  const url = new URL(req.url);

  if (!db) {
    return jsonResponse({
      ok: true,
      dbConnected: false,
      mode: "offline-local",
      message: "Netlify Database (NETLIFY_DB_URL) is not attached in this environment. Farm records remain safely stored locally on this device.",
    });
  }

  if (req.method === "GET") {
    const profileId = sanitizeText(url.searchParams.get("profileId"), 80);
    if (!profileId) {
      return jsonResponse({ ok: false, error: "profileId query parameter is required" }, 400);
    }

    try {
      const [profiles, farms, txs, logs, tasks] = await Promise.all([
        db.sql`SELECT * FROM farmer_profiles WHERE id = ${profileId}`,
        db.sql`SELECT * FROM farm_records WHERE profile_id = ${profileId} ORDER BY updated_at DESC`,
        db.sql`SELECT * FROM farm_transactions WHERE profile_id = ${profileId} ORDER BY tx_date DESC LIMIT 200`,
        db.sql`SELECT * FROM farm_logs WHERE profile_id = ${profileId} ORDER BY log_date DESC LIMIT 200`,
        db.sql`SELECT * FROM crop_calendar_tasks WHERE profile_id = ${profileId} ORDER BY due_date ASC LIMIT 200`,
      ]);
      return jsonResponse({
        ok: true,
        dbConnected: true,
        profile: profiles[0] || null,
        farms,
        transactions: txs,
        logs,
        tasks,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Database read error";
      return jsonResponse({ ok: false, dbConnected: true, error: msg }, 500);
    }
  }

  if (req.method === "POST") {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
    }

    const profile = body.profile as Record<string, unknown> | undefined;
    if (!profile || !profile.id || !profile.name) {
      return jsonResponse({ ok: false, error: "Valid farmer profile (id, name) is required" }, 400);
    }

    const profileId = sanitizeText(profile.id, 80);
    try {
      await db.sql`
        INSERT INTO farmer_profiles (id, name, phone, village, mandal, district, state, category, land_acres, updated_at)
        VALUES (
          ${profileId},
          ${sanitizeText(profile.name, 100)},
          ${sanitizeText(profile.phone, 25)},
          ${sanitizeText(profile.village, 80)},
          ${sanitizeText(profile.mandal, 80)},
          ${sanitizeText(profile.district, 80)},
          ${sanitizeText(profile.state || "Telangana", 60)},
          ${sanitizeText(profile.category || "small", 30)},
          ${Number(profile.landAcres || 0)},
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          village = EXCLUDED.village,
          mandal = EXCLUDED.mandal,
          district = EXCLUDED.district,
          state = EXCLUDED.state,
          category = EXCLUDED.category,
          land_acres = EXCLUDED.land_acres,
          updated_at = NOW()
      `;

      const farms = Array.isArray(body.farms) ? (body.farms as Array<Record<string, unknown>>) : [];
      for (const f of farms.slice(0, 50)) {
        if (!f.id || !f.farmName) continue;
        await db.sql`
          INSERT INTO farm_records (id, profile_id, farm_name, crop, season, area_acres, soil_type, irrigation_type, sowing_date, updated_at)
          VALUES (
            ${sanitizeText(f.id, 80)},
            ${profileId},
            ${sanitizeText(f.farmName, 100)},
            ${sanitizeText(f.crop, 60)},
            ${sanitizeText(f.season, 40)},
            ${Number(f.areaAcres || 0)},
            ${sanitizeText(f.soilType, 40)},
            ${sanitizeText(f.irrigationType, 40)},
            ${f.sowingDate ? sanitizeText(f.sowingDate, 20) : null}::date,
            NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            farm_name = EXCLUDED.farm_name,
            crop = EXCLUDED.crop,
            season = EXCLUDED.season,
            area_acres = EXCLUDED.area_acres,
            soil_type = EXCLUDED.soil_type,
            irrigation_type = EXCLUDED.irrigation_type,
            sowing_date = EXCLUDED.sowing_date,
            updated_at = NOW()
        `;
      }

      const txs = Array.isArray(body.transactions) ? (body.transactions as Array<Record<string, unknown>>) : [];
      for (const tx of txs.slice(0, 200)) {
        if (!tx.id || !tx.title) continue;
        const kind = tx.kind === "income" ? "income" : "expense";
        const amt = Math.max(0, Number(tx.amount || 0));
        await db.sql`
          INSERT INTO farm_transactions (id, profile_id, farm_id, kind, category, title, amount, tx_date, notes)
          VALUES (
            ${sanitizeText(tx.id, 80)},
            ${profileId},
            ${sanitizeText(tx.farmId, 80)},
            ${kind},
            ${sanitizeText(tx.category || "other", 40)},
            ${sanitizeText(tx.title, 120)},
            ${amt},
            ${sanitizeText(tx.date || new Date().toISOString().slice(0, 10), 20)}::date,
            ${sanitizeText(tx.notes, 300)}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      const logs = Array.isArray(body.logs) ? (body.logs as Array<Record<string, unknown>>) : [];
      for (const lg of logs.slice(0, 200)) {
        if (!lg.id || !lg.summary) continue;
        const ltype = ["irrigation", "fertilizer", "crop"].includes(String(lg.logType)) ? String(lg.logType) : "crop";
        await db.sql`
          INSERT INTO farm_logs (id, profile_id, farm_id, log_type, summary, log_date, details)
          VALUES (
            ${sanitizeText(lg.id, 80)},
            ${profileId},
            ${sanitizeText(lg.farmId, 80)},
            ${ltype},
            ${sanitizeText(lg.summary, 200)},
            ${sanitizeText(lg.date || new Date().toISOString().slice(0, 10), 20)}::date,
            ${JSON.stringify(lg.details || {})}::jsonb
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }

      const tasks = Array.isArray(body.tasks) ? (body.tasks as Array<Record<string, unknown>>) : [];
      for (const t of tasks.slice(0, 200)) {
        if (!t.id || !t.taskTitle) continue;
        const st = t.status === "done" ? "done" : "pending";
        await db.sql`
          INSERT INTO crop_calendar_tasks (id, profile_id, farm_id, crop, task_title, due_date, status, reminder_days)
          VALUES (
            ${sanitizeText(t.id, 80)},
            ${profileId},
            ${sanitizeText(t.farmId, 80)},
            ${sanitizeText(t.crop, 60)},
            ${sanitizeText(t.taskTitle, 140)},
            ${sanitizeText(t.dueDate || new Date().toISOString().slice(0, 10), 20)}::date,
            ${st},
            ${Number(t.reminderDays || 1)}
          )
          ON CONFLICT (id) DO UPDATE SET
            status = EXCLUDED.status,
            task_title = EXCLUDED.task_title,
            due_date = EXCLUDED.due_date
        `;
      }

      return jsonResponse({ ok: true, dbConnected: true, syncedAt: new Date().toISOString() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Database sync error";
      return jsonResponse({ ok: false, dbConnected: true, error: msg }, 500);
    }
  }

  return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
};

export const config: Config = {
  path: "/api/farm",
  method: ["GET", "POST"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 40,
  },
};
