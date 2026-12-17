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
