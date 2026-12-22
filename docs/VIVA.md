# Viva notes: the 5 database parts

Simple explanations of every query, in the order the data flows.

---

## 1. Normalizing trigger (`database/05_logic.sql` (trigger `answers_normalize`))

**What it does:** every time a row is inserted into `answers` (or `answer_text` is changed), it saves a cleaned copy in `normalized_text`.

```
'  ACID means   Atomicity, Consistency!! '  ->  'acid means atomicity consistency'
```

**How, step by step (inside out):**
1. `lower(answer_text)` makes everything small letters.
2. `regexp_replace(..., '[[:punct:]]', '', 'g')` removes every punctuation mark. `[[:punct:]]` means "any punctuation character". `'g'` means global: replace all of them, not just the first.
3. `regexp_replace(..., '\s+', ' ', 'g')` turns one or more spaces, tabs or newlines into one space.
4. `btrim(...)` removes spaces at the start and end.
5. If nothing is left (the answer was only spaces or dots), it stores NULL.

**Key words:**
- `RETURNS trigger`: a special function that only a trigger can call. Inside it, `NEW` is the row that is about to be saved.
- **BEFORE** trigger: it runs before the row is written, so changing `NEW.normalized_text` changes what gets saved. An AFTER trigger runs after the row is saved, so changing `NEW` there does nothing.
- **FOR EACH ROW**: runs once per answer row. (`FOR EACH STATEMENT` would run once per INSERT command and has no `NEW`.)
- `UPDATE OF answer_text`: it only fires when that column changes, not for every update.

**Why in the database and not in JavaScript?** The rule is enforced in one place. Every insert gets normalized, whether it comes from the app, the SQL editor or a future app.

---

## 2. `submitAttempt`: Feature 1 (`lib/queries.js`)

**Goal:** save all answers and the score together, in ONE transaction, and block a second submission.

**Steps:**
1. `BEGIN`: start the transaction.
2. `SELECT ... FROM attempts WHERE id = $1 AND student_id = $2 FOR UPDATE`
   - `student_id = $2` means a student can only submit their own attempt. If no row comes back, we throw "Attempt not found".
   - `FOR UPDATE` **locks the row**. If the same student clicks Submit twice at the same moment, the second request waits here until the first one finishes (COMMIT). It then reads `status = 'submitted'` and throws "Already submitted". We tested this with two requests at the same moment: one saved, the other got "Already submitted".
3. One `INSERT INTO answers ... SELECT ... FROM unnest(...)`:
   - `unnest($2::int[], $3::int[], $4::text[], $5::int[])` turns four arrays (question ids, option ids, texts, seconds) into rows. So all answers go in with **one** statement instead of a loop.
   - `JOIN questions q ON ... q.quiz_id = $6` ignores any question id that is not in this quiz (a student can't send fake ids).
   - `LEFT JOIN options o ON o.id = a.option_id AND o.question_id = q.id` checks the option belongs to that question and gives `o.is_correct`.
   - `CASE WHEN q.kind = 'mcq'` keeps option_id only for MCQs, and answer_text only for written questions.
   - `time_spent_seconds` is saved for every answer.
   - The trigger from part 1 fills `normalized_text` automatically.
   - `ON CONFLICT (attempt_id, question_id) DO UPDATE` is a safety net if a row already exists.
4. One `UPDATE attempts ... FROM s, m ... RETURNING`:
   - CTE `s` = sum of `marks` of answers where `is_correct` is true (`FILTER (WHERE a.is_correct)`).
   - CTE `m` = total marks of all MCQs (the max score).
   - Sets `status = 'submitted'`, `submitted_at = now()`, `score`, `tab_switches`.
   - `RETURNING` gives back score and max score without another query.
5. `COMMIT`. If **any** step fails, `catch` runs `ROLLBACK`, so nothing is half saved.
6. `finally { client.release() }` gives the connection back to the pool.

**Why a transaction (ACID)?**
- **Atomicity**: answers and score are saved together or not at all.
- **Consistency**: there is never a "submitted" attempt with missing answers.
- **Isolation**: the row lock stops two submits from both passing.
- **Durability**: after COMMIT the data survives a crash.

**Three layers stop double submission:** the row lock, the status check, and the `UNIQUE (quiz_id, student_id)` constraint on attempts (one attempt per student per quiz).

**Why use `getClient()` and not `query()`?** A transaction must run on ONE connection. `query()` can use a different pool connection each time, so BEGIN and COMMIT might land on different connections.

---

## 3. Copy check: Feature 2 (`public.run_detection` in `database/05_logic.sql`)

> Update (22 Dec): this SQL moved from `lib/queries.js` into the PL/pgSQL function `run_detection()`. The steps below are the same; the app now calls it with `supabase.rpc('run_detection')`. The score formula is the scalar function `pair_score()`.

**Goal:** compare every pair of submitted attempts, store a score for each pair, and flag pairs above the teacher's threshold.

It is one big `INSERT ... SELECT` built from CTEs (`WITH` blocks), then a second INSERT for flags, all inside one transaction.

| CTE | What it gives |
| --- | --- |
| `subs` | ids of submitted attempts of this quiz |
| `pairs` | **self-join** `subs a JOIN subs b ON a.id < b.id`: every pair once |
| `mcq` | per pair, how many MCQs both answered with the **same wrong option** |
| `txt` | per pair, the highest `similarity()` and lowest `levenshtein()` over written answers |
| `counts` | how many MCQ and written questions the quiz has |
| `scored` | the final `overall` score per pair |

**Why `a.id < b.id`?** Without it we get (1,2) and (2,1), plus (1,1) comparing a student with themselves. `<` keeps each pair exactly once. For n students there are n(n-1)/2 pairs (6 students give 15 pairs).

**Same wrong MCQ:** `x.option_id = y.option_id AND x.is_correct = false`. Two students choosing the same *correct* answer is normal. Choosing the same *wrong* answer is suspicious.

**`similarity()` from pg_trgm:** it splits each text into trigrams (groups of 3 letters, e.g. "cat" gives "  c", " ca", "cat", "at "). The score is shared trigrams divided by all distinct trigrams, from 0 (nothing shared) to 1 (identical). Because we compare `normalized_text`, changing capitals, punctuation or spaces makes no difference. Changing a few words lowers the score only a little.

**`levenshtein()` from fuzzystrmatch:** the number of single-letter edits (insert, delete, change) needed to turn one text into the other. 0 means identical. We use `left(..., 255)` to keep it fast on long answers. It is stored to show the teacher, while `similarity()` drives the score.

**The formula (`overall_score`):**
```
overall = 0.7 * text similarity + 0.3 * (same wrong MCQs / number of MCQs)
```
- Written answers get more weight because copied text is stronger evidence.
- An exactly copied written answer alone gives 0.7, which is above the default threshold of 0.60.
- If a quiz has only MCQs, overall = the MCQ part only. If it has only written questions, overall = the text part only (the `CASE`).

**`ON CONFLICT (attempt_a_id, attempt_b_id) DO UPDATE`:** on a re-run the same row is updated instead of creating duplicates. The row keeps its id, so its flag and the teacher's decision are not lost.

**Flags:** `INSERT INTO flags ... WHERE s.overall_score >= z.similarity_threshold ON CONFLICT (similarity_id) DO NOTHING`. `flags.similarity_id` is UNIQUE, so a pair is flagged only once. `rowCount` tells how many new flags were created, and the page shows it ("Compared 3 pairs. 1 new pair flagged").

**Index:** `answers_normalized_trgm_idx` is a GIN index with `gin_trgm_ops`. It speeds up trigram searches like `normalized_text % 'some text'` as the data grows.

---

## 4. `getFlaggedPairs`: Feature 3

One SELECT that joins `flags`, `similarity_results`, `attempts` twice (as `a` and `b`) and `users` twice (`ua`, `ub`) to get both names. Two small sub-queries add up `time_spent_seconds` for each attempt. `ORDER BY s.overall_score DESC` puts the most suspicious pairs first.

**Why join the same table twice?** Each pair has two attempts, so we need two copies of `attempts` and `users` with different aliases.

---

## 5. `getPairComparison`: Feature 3

Three queries:
1. The flag with its scores, the quiz title, and who reviewed it (`LEFT JOIN users r`, because the reviewer is NULL while the flag is pending).
2. Both attempts with student name, score, total time and tab switches.
3. Every question of the quiz with both answers side by side:
   - `LEFT JOIN answers xa ... xb` keeps a question even if a student left it blank.
   - For MCQs it shows the chosen option's text (`oa.body`); for written answers it shows the text.
   - `similarity(xa.normalized_text, xb.normalized_text)` per written question gives the red circled number next to each question.

The yellow highlighting of shared words is done in the page (JavaScript), not in SQL.

---

## Teacher review and audit (already in `lib/data.js`)

`reviewFlag` updates the flag (`status`, `note`, `reviewed_by`, `reviewed_at`) and writes an `audit_log` row **in one transaction**. Its WHERE clause checks the teacher owns the course (`c.teacher_id = $4`), unless the user is an admin. That is role-based access in the database query itself.

---

## Tested flow (all passed)

1. Ali submits: score 2/4.
2. Fatima submits the same written answer with only capitals and spaces changed, plus 2 of the same wrong MCQs. A second submit sent at the same moment was refused with "Already submitted".
3. Ali tries to submit Fatima's attempt: "Attempt not found".
4. Hamza submits a different answer.
5. "Check for copying": 3 pairs compared, 1 flagged (Ali and Fatima, text similarity 1.00, overall 0.85). Hamza's pairs scored 0.06.
6. Running it again: 3 pairs, 0 new flags (no duplicates).
7. The side-by-side page highlights the shared words. The teacher confirms, and the audit log records it.

---

## 6. Student challenge (appeal), new feature (`lib/appeals.js`, migration 002)

**Why:** a confirmed copying decision affects a student's marks, so the student must be able to say "I did not copy" and the teacher must answer.

**Table `appeals`** (12th table): `flag_id`, `student_id`, `reason`, `status` (`open` / `accepted` / `rejected`), `response`, `decided_by`, `decided_at`.
- `UNIQUE (flag_id, student_id)`: each student can challenge a decision only once.
- `CHECK (char_length(btrim(reason)) BETWEEN 20 AND 2000)`: no empty or one-word challenges, enforced by the database itself.
- `CHECK ((status = 'open') = (decided_at IS NULL))`: an open challenge has no decision date, and a decided one must have one.
- `ON DELETE CASCADE` on `flag_id`: if a flag is deleted, its challenges go too.

**Who sees what:** `listStudentFlags` joins `attempts a ON a.id IN (s.attempt_a_id, s.attempt_b_id) AND a.student_id = $1`. A student only gets flags where one of the two attempts is theirs. The other student's name and answers are never selected, so privacy is kept by the query.

**createAppeal (one transaction):**
1. `SELECT ... FOR UPDATE OF f` locks the flag, so the teacher can't change it while the challenge is being saved. The join proves the student is in the pair.
2. If the flag is not `confirmed`, refuse (you can only challenge a decision that was made).
3. `INSERT ... ON CONFLICT (flag_id, student_id) DO NOTHING RETURNING id`. If no row comes back, the student already challenged.
4. Write `audit_log`, then COMMIT.

**decideAppeal (one transaction):**
1. Lock the appeal (`FOR UPDATE OF ap`) and check `c.teacher_id = me` (or admin). This is role-based access inside the query.
2. If it is not `open`, refuse, so it can't be decided twice.
3. Update the appeal. If **accepted**, also update the flag to `dismissed` in the same transaction, so the appeal and the flag can never disagree.
4. Write `audit_log`, then COMMIT.

**Tested:** challenge before confirm is refused; a student not in the pair gets "not found"; a reason that is too short is refused; a second challenge is refused; a student can't decide their own challenge (403); accept clears the flag; deciding twice is refused; all steps appear in the audit log.
