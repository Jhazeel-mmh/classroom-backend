import "dotenv/config";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import classesRouter from "./db/routes/classes.js";
import departmentsRouter from "./db/routes/departments.js";
import enrollmentsRouter from "./db/routes/enrollments.js";
import statsRouter from "./db/routes/stats.js";
import subjectsRouter from "./db/routes/subjects.js";
import usersRouter from "./db/routes/users.js";
import { auth } from "./lib/auth.js";
import { security } from "./middleware/security.js";

const app = express();
const port = Number(process.env.PORT ?? 8000);

if (!process.env.FRONTEND_URL) {
    throw new Error("FRONTEND_URL is not defined");
}

app.use(cors({
    origin: new URL(process.env.FRONTEND_URL).origin,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
}));

app.get("/", (_request, response) => {
    response.send("Classroom backend is running");
});

app.use(security);

// Better Auth reads the raw body, so it goes before express.json().
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());
app.use("/api/classes", classesRouter);
app.use("/api/departments", departmentsRouter);
app.use("/api/enrollments", enrollmentsRouter);
app.use("/api/stats", statsRouter);
app.use("/api/subjects", subjectsRouter);
app.use("/api/users", usersRouter);

const onError: ErrorRequestHandler = (error, req, res, _next) => {
    if (error?.type === "entity.parse.failed") return void res.status(400).json({ error: "Invalid JSON" });
    console.error(`${req.method} ${req.originalUrl}`, error);
    res.status(500).json({ error: "Something went wrong" });
};
app.use(onError);

app.listen(port, (error) => {
    // Express 5 also calls this when the port is taken.
    if (error) throw error;
    console.log(`Server listening at http://localhost:${port}`);
});
