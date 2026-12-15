import type { Config } from "@netlify/functions";
import { onRequestGet } from "../../functions/api/weather.ts";
import { readEnv } from "./_lib/http.mts";

export default async (request: Request) => onRequestGet({
  request,
  env: { WEATHERAPI_KEY: readEnv("WEATHERAPI_KEY") },
});

export const config: Config = {
  path: "/api/weather",
  method: ["GET"],
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 45 },
};
