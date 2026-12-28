import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import express from "express";
import { z } from "zod";
import { user } from "../schema/auth.js";
import { db } from "../index.js";
import { requireAuth } from "../../middleware/auth.js";
import { badRequest, likePattern, listQuery, paginated } from "../../lib/http.js";

const router = express.Router();

const usersQuery = listQuery.extend({ role: z.enum(["student", "teacher", "admin"]).optional() });

// Names and emails are only for staff.
router.get("/", requireAuth("admin", "teacher"), async (req, res) => {
    const query = usersQuery.safeParse(req.query);
    if (!query.success) return badRequest(res, query.error);
    const { search, role, page, limit } = query.data;

    const where = and(
        role ? eq(user.role, role) : undefined,
        search ? or(ilike(user.name, likePattern(search)), ilike(user.email, likePattern(search))) : undefined
    );

    const [totals] = await db.select({ total: count() }).from(user).where(where);
    const data = await db
        .select({ id: user.id, name: user.name, email: user.email, role: user.role, image: user.image })
        .from(user).where(where)
        .orderBy(asc(user.name)).limit(limit).offset((page - 1) * limit);

    res.json(paginated(data, page, limit, totals?.total ?? 0));
});

export default router;
