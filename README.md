# Submi-Track

An academic workflow platform for students, teachers and administrators: assignments, secure submissions, grading, a doubt-resolution community, notifications, analytics and an admin control center.

## Features

| Module | Highlights |
| --- | --- |
| Auth & roles | Email/password, session persistence, Student / Teacher / Admin roles stored in a separate roles table, route + API guards |
| Assignments | Draft → publish → archive, deadlines, marks, attachments, search, filters, pagination |
| Submissions | PDF/DOC/DOCX up to 20 MB (extension + magic-byte checks), resubmission history, late tracking, grading & feedback, signed downloads |
| Analytics | Role-specific dashboards with KPI cards, charts and period/subject filters |
| Doubts | Threaded replies, upvotes, accepted answers, pin/close/hide moderation, reporting |
| Notifications | Database triggers, per-category preferences, dedupe keys, hourly deadline-reminder job |
| Admin | Users & roles, activation, content moderation, report queue, audit log |
| Workspace | Courses, schedule, global search, activity timeline, onboarding tour |

## Tech stack

TanStack Start (React 19, Vite 7, SSR on edge workers), TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, Recharts, Zod, Lovable Cloud (Postgres, auth, storage, cron).

## Architecture

```text
src/
  routes/            File-based routes (/, /login, /signup, /app/*)
  components/        UI: layout, dashboards, modules, admin, notifications, onboarding
  lib/*.functions.ts Server functions (validated, auth middleware, RLS-scoped)
  lib/security.ts    Sanitisation + rate limiting helpers
  lib/upload.ts      Client file validation + private uploads
  server.ts          Security headers, same-origin CORS
```

Security model: Row-Level Security on every table, `has_role()` security-definer checks, privileged client loaded only inside handlers after role verification, per-user rate limits, input sanitisation, private storage with short-lived signed URLs.

## Environment

Copy `.env.example` to `.env`:

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` | Browser backend config (public) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Server-side backend config |
| `VITE_APP_NAME`, `VITE_DEFAULT_INSTITUTION` | Branding |

Service-role keys are injected by the platform and never committed.

## Development

```sh
bun install
bun run dev
```

The first account to sign up can claim the Admin role; later accounts choose Student or Teacher.

## Deployment

Publish from the Lovable editor. Backend changes (database, policies, scheduled jobs) apply immediately; frontend changes go live when you click Update in the publish dialog.
