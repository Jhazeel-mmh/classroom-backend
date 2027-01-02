# Classroom: Backend

The API of a classroom management system: departments, subjects, classes and enrollments, with role-based access. The frontend is [classroom-frontend](https://github.com/Jhazeel-mmh/classroom-frontend).

![A teacher's view of a class: details, schedule, invite code and students](https://raw.githubusercontent.com/Jhazeel-mmh/classroom-frontend/main/docs/class-teacher.png)

## Stack

- **Node.js + Express 5**, written in TypeScript and run with `tsx`
- **PostgreSQL on [Neon](https://neon.tech)** with **Drizzle ORM** (schema, typed queries, migrations)
- **[Better Auth](https://better-auth.com)**: email and password, cookie sessions
- **[Arcjet](https://arcjet.com)**: shield, bot detection and rate limiting per role
- **Zod** for request validation

## Roles

| Role | Can do |
| --- | --- |
| Student | Browse departments, subjects and classes; join a class with its invite code |
| Teacher | The above (except joining), create classes, see their students and the people list |
| Admin | Everything: also create departments and subjects, and create classes for any teacher |

People sign up as student or teacher. Admin cannot be chosen: run `pnpm make-admin you@example.com` on an existing account.

> Anyone can sign up as a teacher. For a real school, accounts should be approved first.

## API

All routes except `/api/auth/*` need a session. Lists accept `page`, `limit` (max 100) and `search`, and answer `{ data, pagination }`.

| Method and path | Who | Notes |
| --- | --- | --- |
| `/api/auth/*` | anyone | Better Auth (sign up, sign in, sign out, session) |
| `GET /api/stats` | signed in | Totals and your classes |
| `GET /api/departments` · `POST` | signed in · admin | |
| `GET /api/subjects` · `POST` | signed in · admin | `department` filters by name |
| `GET /api/classes` · `POST` | signed in · teacher, admin | `status`, `mine=true` |
| `GET /api/classes/:id` | signed in | Invite code and teacher email only for the class; student list only for its teacher and admins |
| `POST /api/enrollments` | student | `{ inviteCode }`; respects the class capacity |
| `GET /api/users` | teacher, admin | `role` |

## Data model

```
departments ──< subjects ──< classes >── user (teacher)
                                │
                                └──< enrollments >── user (student)
```

Plus Better Auth's `session`, `account` and `verification` tables.

## Run it locally

You need Node.js 22 (22.21 or later) or 24 (24.5 or later), [pnpm](https://pnpm.io/installation) and a PostgreSQL database on [Neon](https://neon.tech).

```bash
git clone https://github.com/Jhazeel-mmh/classroom-backend.git
cd classroom-backend
pnpm install
cp .env.example .env          # set DATABASE_URL and BETTER_AUTH_SECRET
pnpm db:migrate               # create the tables
pnpm dev                      # http://localhost:8000
```

To use it with the interface and create your first admin, follow the [full local guide](https://github.com/Jhazeel-mmh/classroom-frontend#run-it-locally) in the frontend repo.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Connection string from your Neon dashboard |
| `FRONTEND_URL` | Where the frontend runs, for CORS and cookies |
| `BETTER_AUTH_SECRET` | Output of `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Where this API runs |
| `ARCJET_KEY` | Optional. Without it the protection is off |
| `ARCJET_MODE` | `DRY_RUN` only logs, handy with Bruno or curl. Remove it in production |

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the server in watch mode |
| `pnpm build` / `pnpm start` | Compile to `dist/` and run it |
| `pnpm typecheck` | Type-check without building |
| `pnpm db:generate` / `pnpm db:migrate` | Create and apply migrations |
| `pnpm make-admin <email>` | Give an account the admin role |

The cookie settings assume the frontend and the API share a site (as with two `localhost` ports). Hosting them on unrelated domains needs extra Better Auth cookie configuration.
