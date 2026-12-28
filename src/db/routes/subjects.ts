import { and, eq, getTableColumns, ilike, or, sql, desc } from "drizzle-orm";
import express from "express";
import { z } from "zod";
import { departments, subjects } from "../schema/app.js";
import { db } from "../index.js";
import { requireAuth } from "../../middleware/auth.js";
import { badRequest, isUniqueViolation } from "../../lib/http.js";

const router = express.Router();

const MAX_LIMIT = 100;

const parsePositiveInteger = (
    value: unknown,
    fallback: number,
    max = Number.MAX_SAFE_INTEGER
): number | undefined => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value)) return undefined;

    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= max ? parsed : undefined;
};

// get all subjects with optional research, filtering and pagination
router.get("/", requireAuth(), async (req, resp) => {
    try {
        const { search, department, page, limit } = req.query;

        const currentPage = parsePositiveInteger(page, 1);
        const limitPerPage = parsePositiveInteger(limit, 10, MAX_LIMIT);

        if (currentPage === undefined || limitPerPage === undefined) {
            return resp.status(400).json({
                error: `Invalid pagination parameters: page must be a positive integer and limit must be an integer between 1 and ${MAX_LIMIT}`,
            });
        }

        const offset = (currentPage - 1) * limitPerPage;
        if (!Number.isSafeInteger(offset)) {
            return resp.status(400).json({ error: "Invalid pagination parameters" });
        }

        const filterConditions = []
        if (typeof search === "string"){
            filterConditions.push(
                or(
                    ilike(subjects.name, `%${search}%`),
                    ilike(subjects.code, `%${search}%`)
                )
            )
            
        }

        if (typeof department === "string"){
            filterConditions.push(
                ilike(departments.name, `%${department}%`)
            )
        }

        const whereClause = filterConditions.length > 0 ? and(... filterConditions) : undefined;

        const countResult = await db
            .select({ count: sql<number>`count(*)`})
            .from(subjects)
            .leftJoin(departments, eq( subjects.departmentId, departments.id))
            .where(whereClause);

        const totalCount = Number(countResult[0]?.count ?? 0);

        const subjectList = await db.select({
            ...getTableColumns(subjects),
            department: { ... getTableColumns(departments)}
        })
        .from(subjects)
        .leftJoin(departments, eq(subjects.departmentId, departments.id))
        .where(whereClause)
        .orderBy(desc(subjects.createdAt), desc(subjects.id))
        .limit(limitPerPage)
        .offset(offset);

        resp.status(200).json({
            data: subjectList,
            pagination: {
                page: currentPage, 
                limit: limitPerPage,
                total: totalCount,
                totalPages: Math.ceil(totalCount / limitPerPage),
            }
        })

    } catch (error) {
        console.error(`GET /subjects error ${error}`);
        resp.status(500).json({ error: 'Failed to get subjects'});
    }
});

const newSubject = z.object({
    departmentId: z.coerce.number().int().positive(),
    code: z.string().trim().min(3).max(50),
    name: z.string().trim().min(3).max(255),
    description: z.string().trim().max(255).optional(),
});

router.post("/", requireAuth("admin"), async (req, resp) => {
    const body = newSubject.safeParse(req.body);
    if (!body.success) return badRequest(resp, body.error);

    const [department] = await db.select({ id: departments.id }).from(departments)
        .where(eq(departments.id, body.data.departmentId));
    if (!department) return void resp.status(400).json({ error: "That department does not exist" });

    try {
        const [created] = await db.insert(subjects)
            .values({ ...body.data, description: body.data.description ?? null })
            .returning();
        resp.status(201).json({ data: created });
    } catch (error) {
        if (isUniqueViolation(error)) return void resp.status(409).json({ error: "That subject code already exists" });
        throw error;
    }
});

export default router;
