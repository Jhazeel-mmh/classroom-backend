import { count, desc, eq } from "drizzle-orm";
import express from "express";
import { classes, departments, subjects } from "../schema/app.js";
import { user } from "../schema/auth.js";
import { db } from "../index.js";
import { requireAuth } from "../../middleware/auth.js";
import { belongsTo } from "./classes.js";

const router = express.Router();

router.get("/", requireAuth(), async (_req, res) => {
    const current = res.locals.user;
    const [departmentCount, subjectCount, classCount, teacherCount, studentCount, myClasses] = await Promise.all([
        db.select({ total: count() }).from(departments),
        db.select({ total: count() }).from(subjects),
        db.select({ total: count() }).from(classes),
        db.select({ total: count() }).from(user).where(eq(user.role, "teacher")),
        db.select({ total: count() }).from(user).where(eq(user.role, "student")),
        current.role === "admin"
            ? Promise.resolve([])
            : db.select({ id: classes.id, name: classes.name }).from(classes)
                .where(belongsTo(current)).orderBy(desc(classes.createdAt)).limit(6),
    ]);

    res.json({
        data: {
            departments: departmentCount[0]?.total ?? 0,
            subjects: subjectCount[0]?.total ?? 0,
            classes: classCount[0]?.total ?? 0,
            teachers: teacherCount[0]?.total ?? 0,
            students: studentCount[0]?.total ?? 0,
            myClasses,
        },
    });
});

export default router;
