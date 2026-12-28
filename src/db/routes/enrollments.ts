import { and, eq, sql } from "drizzle-orm";
import express from "express";
import { z } from "zod";
import { classes, enrollments } from "../schema/app.js";
import { db } from "../index.js";
import { requireAuth } from "../../middleware/auth.js";
import { badRequest } from "../../lib/http.js";

const router = express.Router();

// Students join with the code their teacher shares.
const joinBody = z.object({ inviteCode: z.string().trim().toLowerCase().min(1).max(16) });

router.post("/", requireAuth("student"), async (req, res) => {
    const body = joinBody.safeParse(req.body);
    if (!body.success) return badRequest(res, body.error);
    const studentId: string = res.locals.user.id;

    const [found] = await db.select({ id: classes.id, status: classes.status }).from(classes)
        .where(eq(classes.inviteCode, body.data.inviteCode));
    if (!found) return void res.status(404).json({ error: "No class uses that invite code" });
    if (found.status !== "active") return void res.status(409).json({ error: "That class is not active" });

    // The batch is one transaction: locking the class row first makes the seat count reliable.
    await db.batch([
        db.execute(sql`select id from ${classes} where ${classes.id} = ${found.id} for update`),
        db.execute(sql`
            insert into ${enrollments} (student_id, class_id)
            select ${studentId}, ${classes.id} from ${classes}
            where ${classes.id} = ${found.id}
              and (select count(*) from ${enrollments} where ${enrollments.classId} = ${found.id}) < ${classes.capacity}
            on conflict do nothing`),
    ]);

    const [enrollment] = await db.select().from(enrollments)
        .where(and(eq(enrollments.classId, found.id), eq(enrollments.studentId, studentId)));
    if (!enrollment) return void res.status(409).json({ error: "The class is full" });

    res.status(201).json({ data: enrollment });
});

export default router;
