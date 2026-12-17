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

1. In Supabase, open SQL Editor and run `db/schema.sql`, then `db/your_part.sql`.
   (An existing database from before the rename: run `db/migrations/002_appeals_and_rename.sql` instead.)
2. `npm run seed` creates the demo accounts and Quiz 1.
3. `npm run dev` and open http://localhost:3000

Demo accounts (password `password123`):

- teacher@cheatchecker.test
- student1@cheatchecker.test to student6@cheatchecker.test
- admin@cheatchecker.test (exam office: all quizzes and the full audit log)

## Where things are

| Path | What |
| --- | --- |
| `db/schema.sql` | 12 tables, extensions, indexes |
| `db/your_part.sql` | normalizing trigger (written by the team) |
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
