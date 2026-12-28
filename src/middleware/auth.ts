import type { RequestHandler, Request } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import type { Role } from "../db/schema/auth.js";

export type SessionUser = { id: string; name: string; email: string; role: Role };

export const getSessionUser = async (req: Request): Promise<SessionUser | null> => {
    const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!result) return null;
    const { id, name, email, role } = result.user as unknown as SessionUser;
    return { id, name, email, role };
};

/** Requires a signed-in user and, when roles are given, one of those roles. */
export const requireAuth = (...roles: Role[]): RequestHandler => async (req, res, next) => {
    const user = await getSessionUser(req);
    if (!user) return void res.status(401).json({ error: "Sign in required" });
    if (roles.length > 0 && !roles.includes(user.role)) {
        return void res.status(403).json({ error: "You are not allowed to do this" });
    }
    res.locals.user = user;
    next();
};
