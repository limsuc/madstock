import { getCache } from "@vercel/functions";

type CacheEntry<T> = { value: T; expiresAt: number };

const memoryCache = new Map<string, CacheEntry<unknown>>();
const runtimeCache = getCache({ namespace: "madstock-market" });

export async function readMarketCache<T>(key: string) {
  const memory = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (memory && memory.expiresAt > Date.now()) return memory.value;
  if (!process.env.VERCEL) return null;
  try {
    const entry = await runtimeCache.get(key) as CacheEntry<T> | null;
    if (!entry || entry.expiresAt <= Date.now()) return null;
    memoryCache.set(key, entry);
    return entry.value;
  } catch { return null; }
}

export async function writeMarketCache(key: string, value: unknown, expiresAt: number) {
  const entry = { value, expiresAt };
  memoryCache.set(key, entry);
  if (!process.env.VERCEL) return;
  try {
    await runtimeCache.set(key, entry, {
      ttl: Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000)),
      tags: ["madstock-market"],
      name: "MAD STOCK market data",
    });
  } catch { /* In-memory cache remains available during a transient cache outage. */ }
}
