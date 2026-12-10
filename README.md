# Classroom: Backend

> 🚧 Work in progress

The API for a classroom management system: departments, subjects and, later, classes and enrollments. The frontend is [classroom-frontend](https://github.com/Jhazeel-mmh/classroom-frontend).

## Stack

- **Node.js + Express 5**, written in TypeScript and run with `tsx`
- **PostgreSQL on [Neon](https://neon.tech)** (serverless driver)
- **Drizzle ORM** for the schema, typed queries and migrations

## Data model

```
departments                     subjects
───────────                     ────────
id          (identity, PK)  ◄── department_id (FK, on delete restrict)
code        (unique)            id            (identity, PK)
name                            code          (unique)
description                     name
created_at / updated_at         description
                                created_at / updated_at
```

`updated_at` is refreshed automatically on every update. The inferred types (`Department`, `NewDepartment`, `Subject`, `NewSubject`) are exported from the schema, so the queries are fully typed.

## Getting started

```bash
git clone https://github.com/Jhazeel-mmh/classroom-backend.git
cd classroom-backend
pnpm install
cp .env.example .env          # paste your Neon connection string into DATABASE_URL
pnpm db:migrate               # create the tables
pnpm dev                      # http://localhost:8000
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the server in watch mode |
| `pnpm build` / `pnpm start` | Compile to `dist/` and run it |
| `pnpm db:generate` | Generate a migration from schema changes |
| `pnpm db:migrate` | Apply the migrations |
| `pnpm db:demo` | Run a create / read / update / delete round trip against the database |

## Roadmap

- [x] Database schema and migrations for departments and subjects
- [ ] REST endpoints for departments and subjects
- [ ] Classes, teachers and student enrollments
- [ ] Authentication
