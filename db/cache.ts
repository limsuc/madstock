import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { marketCache } from "./schema";

export async function readMarketCache<T>(key: string) {
  const db = await getDb();
  const [row] = await db.select().from(marketCache).where(eq(marketCache.key, key)).limit(1);
  if (!row || row.expiresAt <= Date.now()) return null;
  try { return JSON.parse(row.value) as T; }
  catch { return null; }
}

export async function writeMarketCache(key: string, value: unknown, expiresAt: number) {
  const now = Date.now();
  const db = await getDb();
  await db.insert(marketCache).values({ key, value: JSON.stringify(value), expiresAt, updatedAt: now })
    .onConflictDoUpdate({ target: marketCache.key, set: { value: JSON.stringify(value), expiresAt, updatedAt: now } });
}
