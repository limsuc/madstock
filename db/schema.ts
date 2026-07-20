import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const marketCache = sqliteTable("market_cache", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});
