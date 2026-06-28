import { drizzle } from "drizzle-orm/postgres-js";
import type { PgDatabase } from "drizzle-orm/pg-core";
import type { PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export { schema };
export type { RuleCondition } from "./schema.ts";

// Use PgDatabase as the base so transaction objects (PgTransaction extends PgDatabase)
// are assignable to Db without requiring the $client property from PostgresJsDatabase.
export type Db = PgDatabase<PostgresJsQueryResultHKT, typeof schema>;

let _db: Db | null = null;

// Lazy singleton — không throw lúc import (build route Next an toàn); chỉ khi gọi.
export function getDb(): Db {
  if (_db) return _db;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  _db = drizzle(postgres(connectionString), { schema });
  return _db;
}
