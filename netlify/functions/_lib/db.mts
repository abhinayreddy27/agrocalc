import { getDatabase } from "@netlify/database";

const memoryCache = new Map<string, { expiresAt: number; value: unknown }>();

export function getOptionalDb() {
  const hasUrl = Boolean(process.env.NETLIFY_DB_URL || process.env.DATABASE_URL);
  if (!hasUrl) return null;
  try {
    return getDatabase();
  } catch {
    return null;
  }
}

export async function getCachedOrFetch<T>(
  cacheKey: string,
  ttlSeconds: number,
  source: string,
  fetcher: () => Promise<T>
): Promise<{ data: T; cached: boolean; fetchedAt: string }> {
  const now = Date.now();
  const mem = memoryCache.get(cacheKey);
  if (mem && mem.expiresAt > now) {
    return {
      data: mem.value as T,
      cached: true,
      fetchedAt: new Date(mem.expiresAt - ttlSeconds * 1000).toISOString(),
    };
  }

  const db = getOptionalDb();
  if (db) {
    try {
      const rows = await db.sql<{ payload: T; fetched_at: string }>`
        SELECT payload, fetched_at
        FROM api_cache
        WHERE cache_key = ${cacheKey} AND expires_at > NOW()
        LIMIT 1
      `;
      if (rows.length > 0) {
        const fetchedAt = new Date(rows[0].fetched_at).toISOString();
        memoryCache.set(cacheKey, {
          expiresAt: now + ttlSeconds * 1000,
          value: rows[0].payload,
        });
        return { data: rows[0].payload, cached: true, fetchedAt };
      }
    } catch {
      // Table may not exist yet in local dev before migration
    }
  }

  const fresh = await fetcher();
  const fetchedAt = new Date().toISOString();
  memoryCache.set(cacheKey, {
    expiresAt: now + ttlSeconds * 1000,
    value: fresh,
  });

  if (db) {
    try {
      const expiresAt = new Date(now + ttlSeconds * 1000).toISOString();
      await db.sql`
        INSERT INTO api_cache (cache_key, source, payload, fetched_at, expires_at)
        VALUES (${cacheKey}, ${source}, ${JSON.stringify(fresh)}::jsonb, NOW(), ${expiresAt}::timestamptz)
        ON CONFLICT (cache_key) DO UPDATE SET
          source = EXCLUDED.source,
          payload = EXCLUDED.payload,
          fetched_at = NOW(),
          expires_at = EXCLUDED.expires_at
      `;
    } catch {
      // Non-fatal cache write skip
    }
  }

  return { data: fresh, cached: false, fetchedAt };
}

export async function logApiHealth(
  endpoint: string,
  provider: string,
  statusCode: number,
  ok: boolean,
  latencyMs: number,
  message: string
) {
  const db = getOptionalDb();
  if (!db) return;
  try {
    await db.sql`
      INSERT INTO api_health_logs (endpoint, provider, status_code, ok, latency_ms, message)
      VALUES (${endpoint}, ${provider}, ${statusCode}, ${ok}, ${latencyMs}, ${message.slice(0, 300)})
    `;
  } catch {
    // Non-fatal logging
  }
}
