# Lab task: Cheatchecker, Online Quiz Platform with Automated Cheating Detection

Course: Advance Database Systems, UMT Lahore
Team: Shameer (F2023266578), Noor ul Huda (F2023266591), Khadija Idrees (F2023266566), Muhammad Ramzan (F2024266485)
ERD: https://miro.com/app/board/uXjVEFKJayU=/

## What the teacher asked for

- Develop the 3 proposed features with frontend, backend and database.
- Frontend and backend may be vibe coded with an AI tool.
- The database queries must be written and implemented by us.
- All 3 features must work and be deployed on Vercel (we used Netlify because the Vercel account had no free plan; confirm with the teacher).
- The design must not look AI generated.

## The 3 features

### 1. Quiz and attempt management
- Teachers create courses and quizzes (MCQ and written answers).
- Students attempt the quiz in the app; each answer is saved with the time spent on it.
- Submission is ONE transaction: answers and score are saved together, and a second submission is blocked.

Database work (ours): `submitAttempt` in `lib/queries.js`.

### 2. Answer normalization and similarity engine
- A trigger stores a normalized copy of every written answer (lowercase, punctuation removed, extra spaces collapsed).
- Queries compare every pair of attempts:
  - identical WRONG MCQ answers,
  - fuzzy text similarity with `pg_trgm` `similarity()` and `fuzzystrmatch` `levenshtein()`.
- Pairs at or above the teacher's threshold are flagged.

Database work (ours): the trigger in `database/05_logic.sql` (trigger `answers_normalize`), and `runSimilarity` in `lib/queries.js`.

### 3. Teacher review dashboard and audit
- Flagged pairs shown side by side with score and timing; shared words highlighted.
- Teacher confirms or dismisses each pair.
- Role based access (teacher, student, admin) and an audit log.

Database work (ours): `getFlaggedPairs` and `getPairComparison` in `lib/queries.js`.

### 4. Student challenge (added on the teacher's request)
- When the teacher confirms a copying decision, both students see it on their page (without the other student's name or answers).
- A student can challenge it once, explaining how they wrote their answers.
- The teacher accepts (the pair is cleared) or rejects (the decision stays), with a reply. Everything goes into the audit log.

Database work: table `appeals` (database/02_tables.sql) and `lib/appeals.js`.

## Who writes what

| Part | Written by | File |
| --- | --- | --- |
| Tables, keys, indexes, extensions | Generated, reviewed by us | `database/01_schema.sql` to `03_rules.sql` |
| Normalizing trigger | Us | `database/05_logic.sql` (trigger `answers_normalize`) |
| Submit transaction | Us | `lib/queries.js` `submitAttempt` |
| Pairwise similarity + flags | Us | `lib/queries.js` `runSimilarity` |
| Flagged pairs list | Us | `lib/queries.js` `getFlaggedPairs` |
| Side by side comparison | Us | `lib/queries.js` `getPairComparison` |
| Plain lookups and inserts | Generated | `lib/data.js` |
| Pages, API routes, design | Generated | `app/`, `components/` |

The input and the exact return shape of each of our functions is written in the comment above it in `lib/queries.js`.

## Work steps

1. [x] `npm install` and `npm run build` pass.
2. [x] Create the Supabase project. Run `database/01_schema.sql` to `03_rules.sql` in the SQL Editor.
3. [ ] Copy the Transaction pooler connection string (port 6543) into `.env.local` as `DATABASE_URL`, add `SESSION_SECRET`.
4. [ ] `npm run db:setup`, then `npm run dev`. Log in as teacher@cheatchecker.test and student1@cheatchecker.test (password123).
5. [x] Push to GitHub. Import the repo in Netlify (https://cheatchecker-umt.netlify.app), add `DATABASE_URL` and `SESSION_SECRET`, deploy.
6. [x] Write the trigger in `database/05_logic.sql` (trigger `answers_normalize`), run it in the SQL Editor.
7. [x] Write `submitAttempt`. Test: hand in once works, second time says "Already submitted".
8. [x] Write `runSimilarity`. Test: "Check for copying" shows pairs checked and flagged.
9. [x] Write `getFlaggedPairs` and `getPairComparison`. Test: the flagged list and the side by side page.
10. [ ] Full test on the live URL:
    - student1 and student2 both attempt Quiz 1,
    - student2 copies student1's written answer, changing only capital letters,
    - teacher presses "Check for copying",
    - the pair appears with a high score,
    - the side by side page highlights the shared words,
    - teacher confirms it and the audit log shows the decision.
11. [ ] Prepare viva answers (see below).

## Viva questions to prepare

Answers and line-by-line explanations: [VIVA.md](VIVA.md)

- Why is submission one transaction? What happens if the server crashes halfway?
- How do you stop the same attempt being submitted twice at the same moment? (row lock, status check, unique constraint)
- BEFORE vs AFTER trigger. Why must the normalizing trigger be BEFORE?
- What is a trigram? How does `similarity()` turn two strings into a number from 0 to 1?
- Difference between `similarity()` and `levenshtein()`. Why use both?
- Why compare `a.id < b.id` in the self join? How many pairs for n attempts? (n(n-1)/2)
- Why does `answers.normalized_text` have a GIN `gin_trgm_ops` index?
- How does re-running detection avoid duplicate rows and keep earlier reviews? (`ON CONFLICT`)
- How is role based access enforced? What goes into the audit log?
