import { getDb } from "@qr/db";
import { schema } from "@qr/db";
import { eq } from "drizzle-orm";

const db = getDb();
const users = await db.select().from(schema.users).where(eq(schema.users.email, "o@x.vn"));
if (users.length === 0) {
  console.log("User not found");
  process.exit(1);
}
const u = users[0]!;
console.log(JSON.stringify({
  id: u.id,
  email: u.email,
  is_admin: u.is_admin,
  has_pw: !!u.password_hash,
  pw_len: u.password_hash?.length ?? 0,
  status: u.status,
  pw_prefix: u.password_hash ? u.password_hash.substring(0, 20) : null,
}, null, 2));
process.exit(0);
