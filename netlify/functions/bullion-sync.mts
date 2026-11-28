import type { Config } from "@netlify/functions";
import { getOptionalDb } from "./_lib/db.mts";
import { syncIbjaRates } from "./_lib/ibja.mts";

export default async () => {
  const db = getOptionalDb();
  const result = await syncIbjaRates(db, "scheduled");
  console.log("[bullion-sync]", result.status, result.message);
};

// Runs twice daily Mon-Fri right after IBJA AM (13:00 IST) and PM (19:00 IST) publications to minimize Netlify credits
export const config: Config = {
  schedule: "30 7,13 * * 1-5",
};
