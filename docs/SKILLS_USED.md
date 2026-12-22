# Skills used in this work

Date: 15 Dec 2026

| Step | What was done | Skill used |
| --- | --- | --- |
| 1. Rebuild project | Wrote schema, seed, lib, API routes, pages, components, design CSS | No skill (written directly) |
| 2. Task file | docs/TASK.md with the 3 features, work steps, viva questions | No skill |
| 3. Build and local test | npm install, npm run build, tested login, roles, quiz and course creation on a local Postgres | No skill |
| 4. GitHub push | Pushed to cloudbeing/Web_App_Cheating_detection after you connected GitHub | No skill |
| 5. Supabase setup | Created project verbatim-quiz, ran schema.sql + seed.sql in the SQL Editor, read the Transaction pooler string | built-in-browser |
| 6. Vercel attempt | Tried to import the repo; account had no free Hobby team, so stopped | built-in-browser |
| 7. Netlify deploy | Imported the repo, set project name, found the wrong password in function logs, redeployed | built-in-browser |
| 8. Live test | Logged in as teacher on the live site (then verbatim-quiz.netlify.app) and checked the quiz page | built-in-browser |
| 9. SQL parts (after your teacher allowed it) | Wrote the trigger in db/your_part.sql and submitAttempt, runSimilarity, getFlaggedPairs, getPairComparison in lib/queries.js, tested locally | No skill |
| 10. Viva notes | docs/VIVA.md explains every query line by line | No skill |
| 11. Trigger on Supabase | Ran db/your_part.sql in the Supabase SQL Editor | built-in-browser |
| 12. Full live test | 3 students submitted, copy with only capitals changed flagged at 85, side by side page highlights shared words | built-in-browser |

## 17 Dec 2026: rename to Cheatchecker, UI/UX, student challenge

| Step | What was done | Skill used |
| --- | --- | --- |
| 13. UI/UX review and polish | Kept the answer-sheet design; added demo account picker on login, hand-in strip with time left and a confirm step, active menu link, role label, clearer status words, themed focus and text selection, better mobile layout; removed labels above headings; ran the design detector (clean) | impeccable |
| 14. Student challenge feature | appeals table (migration 002), lib/appeals.js, 2 API routes, student decision page, teacher challenge section | No skill |
| 15. Rename | App name Cheatchecker everywhere, demo emails now @cheatchecker.test | No skill |
| 16. Local test | Full challenge flow and screenshots on desktop and mobile with Playwright | No skill |
| 17. Supabase migration | Ran db/migrations/002_appeals_and_rename.sql in the Supabase SQL Editor | built-in-browser |
| 18. Live check | Checked login, teacher, student and flag pages on the live site | built-in-browser |

## 17 Dec 2026 (later): full redesign and new address

| Step | What was done | Skill used |
| --- | --- | --- |
| 19. Full redesign | Replaced the answer-sheet look with a modern app: dark sidebar with menu and user, Bricolage Grotesque headings, white panels, similarity shown as coloured rings (red 75+, orange 50+, blue below), status pills, yellow highlighter kept for shared words, split login screen with a live "flagged pair" example, quiz questions as cards with a dark sticky hand-in bar, mobile top bar. Design detector clean | impeccable |
| 20. Local check | Build, Playwright screenshots of 7 pages on desktop and phone, no console errors | No skill |
| 21. New address | Renamed the Netlify project. "cheatchecker" was already taken by someone else on Netlify, so the address is https://cheatchecker-umt.netlify.app (old verbatim-quiz link no longer works) | built-in-browser |
| 22. Live check | Opened the new address, logged in as the teacher demo account, quiz list loads | built-in-browser |

## 22 Dec 2026: front (login) page redesign

| Step | What was done | Skill used |
| --- | --- | --- |
| 23. UX review of the login page | Checked the live page on a laptop screen: it scrolled, demo accounts were cut off, headline too big. Applied rules: fit one screen, keep focus visible, hover effects only on mouse devices, reduced motion respected | ui-ux-pro-max |
| 24. Login page redesign | Whole page now fits one screen (sizes scale with screen height). Login form in a white card ("Welcome back"), demo accounts as compact buttons with initials, headline with a yellow highlight on "compared.", faint dot-grid background, a 3-step "how it works" strip (hand in, PostgreSQL compares, teacher decides). On phones the form comes first | impeccable |
| 25. Motion | On load the 85 ring fills up, the shared words get highlighted one after another, and the card rises in. Switched off for users who turn on reduced motion | impeccable (motion rules) |
| 26. Accessibility check | axe-core audit of the login page: no problems. Also fixed two problems it found earlier on the New quiz page (colour contrast of "wrong" tag and labels on option fields) | accessibility-engineering |
| 27. Checks | Build, screenshots at laptop (1536x730), large (1920x1000) and phone (390) sizes, no console errors, design detector clean | No skill |

## 22 Dec 2026: CS431L lab requirements (database folder, reports, analytics, RPC)

| Step | What was done | Skill used |
| --- | --- | --- |
| 28. Read the lab PDF | Listed every requirement (file structure, SQL standards, joins, CTEs, views, functions, rpc, DB_README) | No skill |
| 29. /database/ folder | Split the database into 01_schema (schemas audit + analytics, 5 ENUM types), 02_tables, 03_rules (named CHECK/UNIQUE), 04_queries_views (7 views), 05_logic (trigger, pair_score, quiz_pair_report, run_detection), 06_seed (demo story with 5 hand-ins). Old db/ folder removed | No skill |
| 30. Reports and Analytics pages | New pages that read the views and the table function; each section names its SQL object | No skill (same design system as before) |
| 31. supabase.rpc() | Copy check now calls the PL/pgSQL function run_detection with supabase.rpc() (pg fallback when keys are not set) | No skill |
| 32. Tests | Ran 01 to 06 on a brand new local database, ran detection (10 pairs, 3 flagged, one group of 3), full confirm → challenge → accept flow, screenshots, no console errors | No skill |
| 33. DB_README.md | Run order and a table mapping each requirement to file, object and page | No skill |
| 34. Row Level Security | Supabase warned that the tables had no RLS. Added `enable row level security` for all 12 tables to 03_rules.sql (no policies, so the public anon key can read nothing; the app is not affected). Re-tested 01 to 06 on a fresh local database | No skill |
| 35. Load into live Supabase | In the Supabase SQL Editor: dropped the old tables, ran 01 to 06 in order (all "Success"), then a check query: 9 users, 30 answers, 7 views, 3 functions, RLS on 12 tables | built-in-browser |
| 36. Saved queries | Saved each file as a named query in the SQL Editor: 01_schema.sql to 06_seed.sql, plus 07_check.sql (the check query) | built-in-browser |
| 37. Deploy and live check | Pushed to GitHub main, Netlify deployed. On the live site: teacher login works, Reports and Analytics load, Check for copying gives 10 pairs / 3 flagged, Analytics shows the copy group Ali, Fatima, Usman | built-in-browser |
| 38. Netlify keys | Opened Supabase API Keys and Netlify env/deploys pages in the built-in browser, added SUPABASE_URL, filled in the SUPABASE_SECRET_KEY form (user pasted the key) | built-in-browser |
| 39. rpc permission fix | run_detection is now SECURITY DEFINER with a fixed search_path, so the Supabase secret key only needs EXECUTE on it (tested locally as a role with no table rights, applied live with ALTER FUNCTION) | No skill |
