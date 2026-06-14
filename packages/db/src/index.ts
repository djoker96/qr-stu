import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export { schema };

export type Db = ReturnType<typeof drizzle<typeof schema>>;

let _db: Db | null = null;

// Lazy singleton — không throw lúc import (build route Next an toàn); chỉ khi gọi.
export function getDb(): Db {
  if (_db) return _db;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  _db = drizzle(postgres(connectionString), { schema });
  return _db;
}
