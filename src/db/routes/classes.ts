import { randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, getTableColumns, ilike, sql } from "drizzle-orm";
import express from "express";
import { z } from "zod";
import { classes, departments, enrollments, subjects } from "../schema/app.js";
import { user } from "../schema/auth.js";
import { db } from "../index.js";
import { requireAuth, type SessionUser } from "../../middleware/auth.js";
import { badRequest, idParam, likePattern, listQuery, paginated } from "../../lib/http.js";

const router = express.Router();

const classesQuery = listQuery.extend({
    status: z.enum(["active", "inactive"]).optional(),
    mine: z.enum(["true", "false"]).optional(),
});

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

const newClass = z.object({
    subjectId: z.coerce.number().int().positive(),
    teacherId: z.string().optional(), // the form sends "" when a teacher creates the class
    name: z.string().trim().min(2).max(50),
    description: z.string().trim().min(5).max(2000),
    capacity: z.coerce.number().int().min(1).max(1000),
    status: z.enum(["active", "inactive"]).default("active"),
    bannerUrl: z.url({ protocol: /^https$/ }).optional().or(z.literal("")),
    bannerCldPubId: z.string().max(255).optional(),
    schedules: z.array(z.object({ day: z.string().min(1).max(20), startTime: time, endTime: time })
        .refine((s) => s.startTime < s.endTime, "The class must end after it starts"))
        .max(14).default([]),
});

const enrolledCount = sql<number>`(select count(*)::int from ${enrollments} where ${enrollments.classId} = ${classes.id})`;

/** Classes the user teaches (teacher) or is enrolled in (student). */
export const belongsTo = (current: SessionUser) =>
    current.role === "student"
        ? sql`exists (select 1 from ${enrollments} where ${enrollments.classId} = ${classes.id} and ${enrollments.studentId} = ${current.id})`
        : eq(classes.teacherId, current.id);

router.get("/", requireAuth(), async (req, res) => {
    const query = classesQuery.safeParse(req.query);
    if (!query.success) return badRequest(res, query.error);
    const { search, status, mine, page, limit } = query.data;

    const where = and(
        search ? ilike(classes.name, likePattern(search)) : undefined,
        status ? eq(classes.status, status) : undefined,
        mine === "true" ? belongsTo(res.locals.user) : undefined
    );

    const [totals] = await db.select({ total: count() }).from(classes).where(where);
    // The invite code is left out: it is only shown in the detail, to whom it belongs.
    const { inviteCode: _inviteCode, ...columns } = getTableColumns(classes);
    const data = await db
        .select({
            ...columns,
            enrolled: enrolledCount,
            subject: { id: subjects.id, name: subjects.name, code: subjects.code },
            teacher: { id: user.id, name: user.name },
        })
        .from(classes)
        .innerJoin(subjects, eq(classes.subjectId, subjects.id))
        .innerJoin(user, eq(classes.teacherId, user.id))
        .where(where)
        .orderBy(desc(classes.createdAt), desc(classes.id))
        .limit(limit).offset((page - 1) * limit);

    res.json(paginated(data, page, limit, totals?.total ?? 0));
});

router.get("/:id", requireAuth(), async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) return badRequest(res, id.error);
    const current: SessionUser = res.locals.user;

    const [found] = await db
        .select({
            ...getTableColumns(classes),
            enrolled: enrolledCount,
            subject: { id: subjects.id, name: subjects.name, code: subjects.code },
            department: { id: departments.id, name: departments.name },
            teacher: { id: user.id, name: user.name, email: user.email, image: user.image },
        })
        .from(classes)
        .innerJoin(subjects, eq(classes.subjectId, subjects.id))
        .innerJoin(departments, eq(subjects.departmentId, departments.id))
        .innerJoin(user, eq(classes.teacherId, user.id))
        .where(eq(classes.id, id.data));

    if (!found) return void res.status(404).json({ error: "Class not found" });

    const isStaff = current.role === "admin" || found.teacher.id === current.id;
    const [own] = await db.select({ id: enrollments.id }).from(enrollments)
        .where(and(eq(enrollments.classId, found.id), eq(enrollments.studentId, current.id)));

    const students = isStaff
        ? await db.select({ id: user.id, name: user.name, email: user.email, image: user.image })
            .from(enrollments)
            .innerJoin(user, eq(enrollments.studentId, user.id))
            .where(eq(enrollments.classId, found.id))
            .orderBy(asc(user.name))
        : undefined;

    const { inviteCode, teacher, ...rest } = found;
    const { email, ...publicTeacher } = teacher;
    res.json({
        data: {
            ...rest,
            // The teacher's email, like the invite code, is for the class itself.
            teacher: isStaff || own ? teacher : publicTeacher,
            isEnrolled: Boolean(own),
            ...(isStaff || own ? { inviteCode } : {}),
            ...(students ? { students } : {}),
        },
    });
});

router.post("/", requireAuth("admin", "teacher"), async (req, res) => {
    const body = newClass.safeParse(req.body);
    if (!body.success) return badRequest(res, body.error);
    const current: SessionUser = res.locals.user;

    // A teacher creates their own classes; an admin picks the teacher.
    const teacherId = current.role === "teacher" ? current.id : body.data.teacherId;
    if (!teacherId) return void res.status(400).json({ error: "teacherId is required" });

    const [teacher] = await db.select({ id: user.id }).from(user)
        .where(and(eq(user.id, teacherId), eq(user.role, "teacher")));
    if (!teacher) return void res.status(400).json({ error: "That teacher does not exist" });

    const [subject] = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.id, body.data.subjectId));
    if (!subject) return void res.status(400).json({ error: "That subject does not exist" });

    const { bannerUrl, bannerCldPubId, ...values } = body.data;
    const [created] = await db.insert(classes).values({
        ...values,
        teacherId,
        bannerUrl: bannerUrl || null,
        bannerCldPubId: bannerCldPubId || null,
        inviteCode: randomBytes(6).toString("hex"),
    }).returning();

    res.status(201).json({ data: created });
});

export default router;
