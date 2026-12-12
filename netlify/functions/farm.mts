import type { Config } from "@netlify/functions";
import { jsonResponse } from "./_lib/http.mts";

// A database URL does not establish who owns a farm profile. Keep legacy cloud sync
// unavailable until there is server-side identity and per-profile authorization.
export default async () => jsonResponse({
  ok: true,
  dbConnected: false,
  mode: "offline-local",
  message: "Cloud synchronization is unavailable. Farm records remain on this device."
});

export const config: Config = {
  path: "/api/farm",
  method: ["GET", "POST"],
};
