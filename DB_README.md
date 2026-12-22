# Cheatchecker database (CS431L ADBMS Lab)

Live app: https://cheatchecker-umt.netlify.app (Netlify, approved by the instructor in place of Vercel)
Database: Supabase PostgreSQL. The same six files are saved as queries in the Supabase SQL Editor.

## Run order

Run on an **empty** database, top to bottom:

| # | File | What it creates |
| --- | --- | --- |
| 1 | `database/01_schema.sql` | extensions `pg_trgm`, `fuzzystrmatch`; schemas `audit`, `analytics`; ENUM types `user_role`, `question_kind`, `attempt_status`, `flag_status`, `appeal_status` |
| 2 | `database/02_tables.sql` | 12 tables (11 in `public`, `audit.audit_log`) with PK, FK + ON DELETE, NOT NULL, DEFAULT, and indexes |
| 3 | `database/03_rules.sql` | named CHECK and UNIQUE constraints (and the composite FK that checks an answer's option belongs to its question), plus Row Level Security on every table |
| 4 | `database/04_queries_views.sql` | 7 views in `analytics` |
| 5 | `database/05_logic.sql` | trigger + 3 PL/pgSQL functions |
| 6 | `database/06_seed.sql` | demo data only (9 users, 1 course, 2 quizzes, 5 hand-ins) |

Locally: `npm run db:setup` runs the six files in order on `DATABASE_URL`.

## Requirement map

| Lab requirement | SQL file | Database object | Where in the app |
| --- | --- | --- | --- |
| Custom schemas, extensions, ENUM | 01_schema.sql | schemas `audit`, `analytics`; 5 ENUM types | used by every table |
| PK, FK with ON DELETE, NOT NULL, DEFAULT | 02_tables.sql | all 12 tables (e.g. `courses.teacher_id ... on delete restrict`, `attempts.quiz_id ... on delete cascade`, `flags.reviewed_by ... on delete set null`) | whole app |
| Named CHECK constraints | 03_rules.sql | e.g. `quizzes_threshold_range`, `attempts_submitted_has_time`, `appeals_reason_length`, `similarity_pair_ordered` | errors shown on New quiz, hand-in and challenge forms |
| Row Level Security | 03_rules.sql | RLS on for all 12 tables, no policies, so Supabase's public anon key can read nothing (password hashes stay private). The app connects as owner / service_role | nothing visible; it blocks outside access |
| Named UNIQUE constraints | 03_rules.sql | e.g. `users_email_unique`, `attempts_one_per_student`, `flags_one_per_pair`, `appeals_one_per_student` | "Already submitted", "already challenged" messages |
| INNER JOIN + LEFT JOIN, GROUP BY, COALESCE | 04_queries_views.sql | `analytics.v_quiz_overview` | Reports → Quiz overview |
| LEFT JOIN + COALESCE (NULL handling) | 04_queries_views.sql | `analytics.v_student_results` | Reports → Student results ("not started", score 0) |
| SELF JOIN + GROUP BY ... HAVING | 04_queries_views.sql | `analytics.v_shared_wrong_answers` (answers joined to answers) | Reports → Same wrong answers |
| FULL OUTER JOIN | 04_queries_views.sql | `analytics.v_enrolment_vs_attempts` | Reports → Enrolment and attempts |
| Correlated subquery (NOT EXISTS) | 04_queries_views.sql | `analytics.v_students_pending` | Analytics → Students still to hand in |
| Regular CTE (WITH) | 04_queries_views.sql | `analytics.v_question_difficulty` | Analytics → Question difficulty |
| Recursive CTE (WITH RECURSIVE) | 04_queries_views.sql | `analytics.v_copy_groups` | Analytics → Copying groups |
| At least 2 views on a dashboard | 04_queries_views.sql | `v_copy_groups`, `v_question_difficulty`, `v_students_pending`, `v_quiz_overview` | Analytics page |
| Scalar PL/pgSQL function | 05_logic.sql | `public.pair_score(text_sim, same_wrong, n_mcq, n_text)` returns numeric | used by `run_detection`; its result is the Overall column on Reports → Every compared pair |
| Table-valued function (RETURNS TABLE) | 05_logic.sql | `public.quiz_pair_report(quiz_id)` | Reports → Every compared pair |
| Multi-step action via `supabase.rpc()` | 05_logic.sql | `public.run_detection(quiz_id, actor_id)`: permission check → lock quiz → score all pairs → insert flags → audit row, one transaction | Quiz page → **Check for copying** button (`app/api/quizzes/[id]/detect` → `lib/queries.js` → `supabase.rpc('run_detection')`) |
| Trigger | 05_logic.sql | `answers_normalize` → `normalize_answer()` | runs on every hand-in |

## Notes

- **Why `supabase.rpc()` runs on the server:** `run_detection` writes flags, so it must only run for the quiz's teacher. The app checks the login, then calls `supabase.rpc()` from its server code with the secret key. The function itself also checks the person, and `05_logic.sql` revokes it from the browser roles `anon` and `authenticated`.
- **Seed story:** Ali and Fatima hand in the same written answer, Usman rewrites Fatima's lightly, Hamza works alone, Zainab has not started, Mariam is still writing, and Bilal handed in but left the course. Press Check for copying: 10 pairs are compared and 3 flagged, and the three students form one copying group.
- **App-side SQL:** hand-in (`submitAttempt`, transaction with `FOR UPDATE`) and the side-by-side comparison stay in `lib/queries.js` as parameterised queries.
