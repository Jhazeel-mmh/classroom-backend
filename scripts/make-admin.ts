import { eq } from "drizzle-orm";
import { db } from "../src/db/index.js";
import { user } from "../src/db/schema/auth.js";

// Usage: pnpm make-admin you@example.com
const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error("Pass the email of an existing account");

const updated = await db.update(user).set({ role: "admin" }).where(eq(user.email, email))
    .returning({ email: user.email });
console.log(updated.length ? `${email} is now an admin` : `No account uses ${email}`);
if (!updated.length) process.exitCode = 1;
