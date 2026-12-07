# Training Log

[![CI](https://github.com/cmill95/training-log/actions/workflows/ci.yml/badge.svg)](https://github.com/cmill95/training-log/actions/workflows/ci.yml)

A full-stack TypeScript app for coaches and athletes. Coaches create workouts and assign them,
athletes log what they completed, and a dashboard shows each athlete's progress over time.

**Live:** https://training-log-ashy.vercel.app

**Try it:** click **Try as a coach** or **Try as an athlete** on the home page, or sign in with a demo account (password `demo-password` for all):

- Coach: `coach@example.com`: open **Athlete progress** to see the dashboard
- Athletes: `maya@example.com`, `leo@example.com`, `sam@example.com`

Demo data is reset with `npm run db:seed:demo`. You can also sign up with your own account.

<img src="docs/dashboard.png" alt="Coach view of an athlete: done, to do and overdue counts, a weekly completions chart, and recent logs" width="480">

## Features

- **Accounts with roles:** email and password sign-up; each user is a coach or an athlete
- **Coaches** create workouts, assign them to athletes with an optional due date, and see who has completed each one
- **Athletes** see their workouts sorted into to do, overdue and done, and log sets, reps, time and notes
- **Progress dashboard** for coaches: per-athlete counts, completions per week over 8 weeks, and recent logs
- **Works on a phone** (tested at 360px and on a real device) and in dark mode
- Loading skeletons, error pages with retry, a styled 404, and empty states on every page

## Stack

| Layer     | Choice                                                                   |
| --------- | ------------------------------------------------------------------------ |
| Framework | Next.js 16 (App Router, Server Actions) · React 19 · TypeScript (strict) |
| Styling   | Tailwind CSS 4                                                           |
| Database  | Postgres on Neon · Drizzle ORM · node-postgres                           |
| Auth      | Better Auth (email + password, sessions in Postgres)                     |
| Testing   | Vitest (unit + integration against a real Postgres) · Docker Compose     |
| Quality   | ESLint · Prettier · Husky + lint-staged                                  |
| CI/CD     | GitHub Actions · Vercel (preview + production)                           |

## How it fits together

- **Server Components by default.** Pages query the database directly on the server; `"use client"` is only on the forms.
- **Mutations are Server Actions**, not API routes. Every action follows the same order: check the session and role (`requireRole`), validate the input with Zod, then touch the database.
- **The database enforces the rules too:** unique emails, a `role` enum, non-negative sets/reps/time, one log per assignment, and foreign keys. The app validates first for friendly messages; Postgres is the backstop.
- **Coaches only see their own data.** Dashboard queries are scoped to the coach's workouts, and athletes can only log their own assignments (both covered by integration tests).

## Database

Workout data lives in four tables, alongside Better Auth's `sessions`, `accounts` and `verifications`:

```
users ──< workouts ──< assignments >── users
                            │
                            └──< logs   (at most one per assignment)
```

- **No stored status:** an assignment is done when it has a log, and overdue when its `due_date` has passed without one.
- **History is protected:** a workout that has been assigned can't be deleted.
- Migrations are generated SQL files in `drizzle/`, reviewed in PRs. Applied migrations are never edited.

## Testing

| Suite       | Command                    | What it covers                                                                                                                                                                                                             |
| ----------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | `npm test`                 | Pure logic in `src/lib/`: weekly progress, overdue dates, connection strings                                                                                                                                               |
| Integration | `npm run test:integration` | Schema constraints, sign-up and sign-in, role checks, and the coach and athlete server actions against a real Postgres (e.g. an athlete can't log someone else's assignment, a coach can't assign another coach's workout) |

Integration tests run against a throwaway Postgres in Docker (`npm run db:test:up`), never against Neon.

## Development workflow

`main` is protected: every change goes through a pull request.

1. **On commit:** a pre-commit hook formats and lints the staged files, runs the unit tests related to them, and type-checks the project.
2. **On every PR:** GitHub Actions runs Lint, Format, Typecheck, Build, Unit tests and Integration tests in parallel (integration tests use a Postgres service container). All six must pass to merge.
3. **Preview:** Vercel deploys each PR to its own URL, backed by its own Neon database branch.
4. **Deploy:** the Vercel build runs pending migrations before `next build`, so new tables exist before the code that uses them. If a migration fails, the deploy stops and the previous version stays live.
5. **Merge:** PRs are squash-merged, and Vercel deploys `main` to production.

## Getting started

Requires Node.js 22, Docker (for tests) and a Postgres database.

```bash
npm install
```

Create `.env.local`:

```bash
DATABASE_URL="postgresql://..."           # pooled, used by the app
DATABASE_URL_UNPOOLED="postgresql://..."  # direct, used for migrations
BETTER_AUTH_SECRET="..."                  # any long random string
```

If you have access to the Vercel project, `npx vercel link && npx vercel env pull .env.local` does this for you.

Then apply the schema and start the dev server:

```bash
npm run db:migrate
npm run dev            # http://localhost:3000
```

## Scripts

| Command                    | What it does                                          |
| -------------------------- | ----------------------------------------------------- |
| `npm run dev`              | Dev server with Fast Refresh                          |
| `npm run build`            | Production build (also type-checks)                   |
| `npm run lint`             | ESLint                                                |
| `npm run format`           | Format everything with Prettier                       |
| `npm run format:check`     | Check formatting without changing files               |
| `npm run typecheck`        | Generate route types, then `tsc --noEmit`             |
| `npm test`                 | Unit tests                                            |
| `npm run db:test:up`       | Start the test Postgres in Docker                     |
| `npm run test:integration` | Migrate the test database, then run integration tests |
| `npm run db:generate`      | Generate a SQL migration from `src/db/schema.ts`      |
| `npm run db:migrate`       | Apply pending migrations                              |
| `npm run db:seed:demo`     | Recreate the demo accounts and their data             |

## Known limitations

- No teams yet: any coach can assign workouts to any athlete.
- Workouts are free text rather than structured exercises, and logs can't be edited.
- "Overdue" compares dates in UTC, so it can flip a few hours early or late for some time zones.

## Next Up

- An end-to-end Playwright test of the main flow (sign up, assign, log, see it on the dashboard)
- Delete each PR's Neon preview branch automatically when the PR closes
- Set `BETTER_AUTH_URL` in production instead of deriving the site URL from each request
- Coach–athlete teams, and structured exercises with progress per exercise
