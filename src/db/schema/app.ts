import { relations } from "drizzle-orm";
import { index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import { user } from "./auth.js";

const timpestamps = {
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull().$onUpdate(() => new Date()),

};

export const departments = pgTable("departments", {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    code: varchar('code', { length: 50 }).notNull().unique(),
    name: varchar('name', { length: 255 }).notNull(),
    description: varchar('description', { length: 255 }),
    ...timpestamps
});

export const subjects = pgTable("subjects", {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    departmentId: integer('department_id').notNull().references(() => departments.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 255 }).notNull(),
    code: varchar('code', { length: 50 }).unique().notNull(),
    description: varchar('description', { length: 255 }),
    ...timpestamps
});


export const departmentsRelations = relations(departments, ({ many }) => ({ subjects: many(subjects) }));
export const subjectRelation = relations(subjects, ({ one, many }) => ({ departement: one(departments, { fields: [subjects.departmentId], references: [departments.id] }) }));


export const classStatusEnum = pgEnum("class_status", ["active", "inactive"]);

export type Schedule = { day: string; startTime: string; endTime: string };

export const classes = pgTable("classes", {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    subjectId: integer("subject_id").notNull().references(() => subjects.id, { onDelete: "restrict" }),
    teacherId: text("teacher_id").notNull().references(() => user.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    bannerUrl: text("banner_url"),
    bannerCldPubId: text("banner_cld_pub_id"),
    capacity: integer("capacity").notNull(),
    status: classStatusEnum("status").default("active").notNull(),
    inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
    schedules: jsonb("schedules").$type<Schedule[]>().default([]).notNull(),
    ...timpestamps
}, (table) => [
    index("classes_subject_id_idx").on(table.subjectId),
    index("classes_teacher_id_idx").on(table.teacherId),
]);

export const enrollments = pgTable("enrollments", {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    studentId: text("student_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
    uniqueIndex("enrollments_student_class_idx").on(table.studentId, table.classId),
    index("enrollments_class_id_idx").on(table.classId),
]);

export type Department = typeof departments.$inferSelect;
export type NewDepartment = typeof departments.$inferInsert;
export type Subject = typeof subjects.$inferSelect;
export type NewSubject = typeof subjects.$inferInsert;
export type Class = typeof classes.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
