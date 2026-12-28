import "dotenv/config";
import arcjet, { detectBot, shield, slidingWindow } from "@arcjet/node";
import type { RequestHandler } from "express";
import { getSessionUser } from "./auth.js";

const key = process.env.ARCJET_KEY;
// DRY_RUN only logs; useful while testing with Bruno or curl, which count as bots.
const mode = process.env.ARCJET_MODE === "DRY_RUN" ? "DRY_RUN" : "LIVE";

const aj = key
    ? arcjet({
        key,
        rules: [
            shield({ mode }),
            detectBot({ mode, allow: ["CATEGORY:SEARCH_ENGINE", "CATEGORY:PREVIEW"] }),
        ],
    })
    : null;

// Requests per minute for each role. A dashboard page makes several requests.
const LIMITS = { admin: 120, teacher: 80, student: 80, guest: 30 } as const;

const clients = aj
    ? Object.fromEntries(
        Object.entries(LIMITS).map(([role, max]) => [
            role,
            aj.withRule(slidingWindow({ mode, interval: "1m", max })),
        ])
    )
    : null;

if (!key) console.warn("ARCJET_KEY is not set: rate limiting and bot protection are off.");

export const security: RequestHandler = async (req, res, next) => {
    if (!clients) return next();
    try {
        const role = (await getSessionUser(req))?.role ?? "guest";
        const decision = await clients[role]!.protect(req);

        if (decision.isDenied()) {
            if (decision.reason.isRateLimit()) return void res.status(429).json({ error: "Too many requests" });
            if (decision.reason.isBot()) return void res.status(403).json({ error: "Automated requests are not allowed" });
            return void res.status(403).json({ error: "Request blocked by security policy" });
        }
    } catch (error) {
        // Fail open: an Arcjet outage must not take the API down.
        console.error("Arcjet error", error);
    }
    next();
};
