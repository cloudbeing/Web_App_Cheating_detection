# Cheatchecker

Online Quiz Platform with Automated Cheating Detection.
Advance Database Systems lab project, UMT Lahore.

Teachers run quizzes in the app. The database detects copying between students,
even when it is disguised by changing case, spacing, punctuation or a few words.

The lab task, the three features and the work steps are in [docs/TASK.md](docs/TASK.md).

## Stack

- Next.js 14 (App Router, JavaScript): pages and API routes
- PostgreSQL on Supabase, accessed with `pg` through the Transaction pooler (port 6543)
- Extensions: `pg_trgm` (trigram similarity) and `fuzzystrmatch` (Levenshtein distance)
- Signed cookie sessions, scrypt password hashes (no Supabase Auth)
- Deployed on Vercel

## Setup

```bash
npm install
cp .env.example .env.local      # then fill DATABASE_URL and SESSION_SECRET
```

1. On an empty database, run the files in `database/` in order: `01_schema.sql` to `06_seed.sql`
   (Supabase: the six saved queries in the SQL Editor; locally: `npm run db:setup`).
   Run order and the lab requirement map are in [DB_README.md](DB_README.md).
2. `npm run dev` and open http://localhost:3000

Demo accounts (password `password123`):

- teacher@cheatchecker.test
- student1@cheatchecker.test to student7@cheatchecker.test
- admin@cheatchecker.test (exam office: all quizzes and the full audit log)

## Where things are

| Path | What |
| --- | --- |
| `database/01_schema.sql` ... `06_seed.sql` | schemas, ENUM types, tables, rules, views, PL/pgSQL, demo data |
| `DB_README.md` | SQL run order and where each lab requirement lives |
| `lib/reports.js`, `app/reports`, `app/analytics` | Reports and Analytics pages (read the SQL views) |
| `lib/supabase.js` | Supabase client for `supabase.rpc('run_detection')` |
| `lib/queries.js` | the four graded queries (written by the team) |
| `lib/data.js` | plain lookups and inserts |
| `lib/db.js` | pg pool for the Supabase pooler |
| `lib/session.js` | signed cookie and scrypt |
| `app/api/*` | login, logout, courses, quizzes, detection, submit, flag review |
| `app/teacher`, `app/student`, `app/admin` | pages per role |
| `components/` | attempt timer, quiz form, detection button, review buttons |

## Deploying

Live: https://cheatchecker-umt.netlify.app (Netlify; Vercel works the same way)

Import the GitHub repo, keep the defaults (Next.js), and add the two environment
variables `DATABASE_URL` and `SESSION_SECRET` before the first deploy.
