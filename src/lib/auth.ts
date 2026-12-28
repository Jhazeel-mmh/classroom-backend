import "dotenv/config";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { db } from "../db/index.js";
import { account, session, user, verification } from "../db/schema/auth.js";

const { BETTER_AUTH_SECRET, FRONTEND_URL } = process.env;
if (!BETTER_AUTH_SECRET) throw new Error("BETTER_AUTH_SECRET is not defined");
if (!FRONTEND_URL) throw new Error("FRONTEND_URL is not defined");

// Nobody can give themselves the admin role from the API; use `pnpm make-admin`.
const SELF_ASSIGNABLE_ROLES = ["student", "teacher"];

export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:8000",
    secret: BETTER_AUTH_SECRET,
    trustedOrigins: [new URL(FRONTEND_URL).origin],
    database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification } }),
    emailAndPassword: { enabled: true, minPasswordLength: 8 },
    user: {
        additionalFields: {
            role: { type: "string", required: false, defaultValue: "student", input: true },
            imageCldPubId: { type: "string", required: false, input: true },
        },
    },
    databaseHooks: {
        user: {
            create: {
                before: async (data) => {
                    const role = (data as { role?: string }).role ?? "student";
                    if (!SELF_ASSIGNABLE_ROLES.includes(role)) {
                        throw new APIError("BAD_REQUEST", { message: "Role must be student or teacher" });
                    }
                },
            },
            update: {
                before: async (data) => {
                    if ("role" in data) {
                        throw new APIError("FORBIDDEN", { message: "The role cannot be changed" });
                    }
                },
            },
        },
    },
});
