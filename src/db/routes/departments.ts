import { asc, count, eq, ilike, or } from "drizzle-orm";
import express from "express";
import { z } from "zod";
import { departments } from "../schema/app.js";
import { db } from "../index.js";
import { requireAuth } from "../../middleware/auth.js";
import { badRequest, isUniqueViolation, likePattern, listQuery, paginated } from "../../lib/http.js";

const router = express.Router();

const newDepartment = z.object({
    code: z.string().trim().min(2).max(50),
    name: z.string().trim().min(2).max(255),
    description: z.string().trim().max(255).optional(),
});

router.get("/", requireAuth(), async (req, res) => {
    const query = listQuery.safeParse(req.query);
    if (!query.success) return badRequest(res, query.error);
    const { search, page, limit } = query.data;

    const where = search
        ? or(ilike(departments.name, likePattern(search)), ilike(departments.code, likePattern(search)))
        : undefined;

    const [totals] = await db.select({ total: count() }).from(departments).where(where);
    const data = await db.select().from(departments).where(where)
        .orderBy(asc(departments.name)).limit(limit).offset((page - 1) * limit);

    res.json(paginated(data, page, limit, totals?.total ?? 0));
});

router.post("/", requireAuth("admin"), async (req, res) => {
    const body = newDepartment.safeParse(req.body);
    if (!body.success) return badRequest(res, body.error);

    try {
        const [created] = await db.insert(departments)
            .values({ ...body.data, description: body.data.description ?? null })
            .returning();
        res.status(201).json({ data: created });
    } catch (error) {
        if (isUniqueViolation(error)) return void res.status(409).json({ error: "That department code already exists" });
        throw error;
    }
});

export default router;
