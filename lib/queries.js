// =====================================================================
// lib/queries.js  -- the graded database queries
//
// The four functions below are the database queries for features 1-3.
// Each comment states the input and the exact shape the pages and API
// routes expect back. Explanations for the viva are in docs/VIVA.md.
//
// Tools you can use (from ./db):
//   query(sql, params)   one-off query on the pool      -> { rows, rowCount }
//   getClient()          a dedicated connection for a transaction.
//                        Always client.release() in a finally block.
// Always pass values as $1, $2 ... parameters, never build SQL with + or ``.
//
// Note: Postgres numeric columns come back from pg as STRINGS ("0.8732").
// Convert with Number(...) before returning, as the shapes below say "number".
// =====================================================================
import { query, getClient } from './db';
import { getSupabase } from './supabase';

export class TodoError extends Error {
  constructor(fn) {
    super(`Query not written yet: ${fn}`);
    this.name = 'TodoError';
    this.fn = fn;
  }
}

// Throw this from submitAttempt when the attempt is already submitted.
// The API turns it into HTTP 409 "Already submitted".
export class AlreadySubmittedError extends Error {
  constructor() {
    super('This attempt was already submitted.');
    this.name = 'AlreadySubmittedError';
  }
}

// Throw this from submitAttempt when the attempt does not exist or
// does not belong to this student. The API turns it into HTTP 404.
export class AttemptNotFoundError extends Error {
  constructor() {
    super('Attempt not found.');
    this.name = 'AttemptNotFoundError';
  }
}

// ---------------------------------------------------------------------
// Feature 1: submitAttempt
//
// Input (already validated by app/api/attempts/[id]/submit/route.js):
//   {
//     attemptId:   number,
//     studentId:   number,          // logged-in student
//     tabSwitches: number,          // times the student left the tab
//     answers: [
//       { questionId: number,
//         optionId:   number | null, // MCQ choice, null for written
//         text:       string | null, // written answer, null for MCQ
//         seconds:    number }       // time spent on this question
//     ]
//   }
//
// Must, in ONE transaction:
//   - lock the attempt row so two submits at the same moment cannot both pass
//   - throw AttemptNotFoundError if no attempt with this id belongs to studentId
//   - throw AlreadySubmittedError if its status is already 'submitted'
//   - save one row per answer in `answers` (time_spent_seconds, option_id or
//     answer_text, is_correct for MCQs)
//   - compute the score = sum of `marks` of MCQ questions answered correctly
//   - set attempts.status = 'submitted', submitted_at, score, tab_switches
//   - roll back everything if any step fails
//
// Returns:
//   { score: number, maxScore: number }
//   maxScore = sum of marks of all MCQ questions in the quiz.
// ---------------------------------------------------------------------
export async function submitAttempt({ attemptId, studentId, answers, tabSwitches }) {
  // Keep only one answer per question (the last one sent).
  const byQuestion = new Map();
  for (const a of answers) byQuestion.set(a.questionId, a);
  const list = [...byQuestion.values()];

  const client = await getClient();
  try {
    await client.query('BEGIN');

    // 1. Lock this attempt's row. A second submit at the same moment waits
    //    here until we COMMIT, then sees status = 'submitted'.
    const { rows } = await client.query(
      `SELECT id, quiz_id, status
         FROM attempts
        WHERE id = $1 AND student_id = $2
          FOR UPDATE`,
      [attemptId, studentId]
    );
    if (rows.length === 0) throw new AttemptNotFoundError();
    if (rows[0].status === 'submitted') throw new AlreadySubmittedError();
    const quizId = rows[0].quiz_id;

    // 2. Save all answers in one INSERT. unnest() turns the four arrays into
    //    rows. The JOIN on questions ignores question ids that are not in this
    //    quiz; the LEFT JOIN on options checks the option belongs to the
    //    question and tells us whether it is correct.
    //    The normalizing trigger fills normalized_text for written answers.
    await client.query(
      `INSERT INTO answers (attempt_id, question_id, option_id, answer_text,
                            time_spent_seconds, is_correct)
       SELECT $1,
              q.id,
              CASE WHEN q.kind = 'mcq'  THEN o.id END,
              CASE WHEN q.kind = 'text' THEN a.answer_text END,
              a.seconds,
              CASE WHEN q.kind = 'mcq'  THEN coalesce(o.is_correct, false) END
         FROM unnest($2::int[], $3::int[], $4::text[], $5::int[])
                AS a(question_id, option_id, answer_text, seconds)
         JOIN questions q ON q.id = a.question_id AND q.quiz_id = $6
         LEFT JOIN options o ON o.id = a.option_id AND o.question_id = q.id
       ON CONFLICT (attempt_id, question_id) DO UPDATE
          SET option_id          = EXCLUDED.option_id,
              answer_text        = EXCLUDED.answer_text,
              time_spent_seconds = EXCLUDED.time_spent_seconds,
              is_correct         = EXCLUDED.is_correct,
              answered_at        = now()`,
      [
        attemptId,
        list.map((a) => a.questionId),
        list.map((a) => a.optionId),
        list.map((a) => a.text),
        list.map((a) => a.seconds),
        quizId,
      ]
    );

    // 3. Score = marks of correctly answered MCQs. Mark the attempt submitted
    //    in the same statement, and return the max possible MCQ marks.
    const result = await client.query(
      `WITH s AS (
         SELECT coalesce(sum(q.marks) FILTER (WHERE a.is_correct), 0) AS score
           FROM answers a
           JOIN questions q ON q.id = a.question_id
          WHERE a.attempt_id = $1
       ),
       m AS (
         SELECT coalesce(sum(marks), 0) AS max_score
           FROM questions
          WHERE quiz_id = $2 AND kind = 'mcq'
       )
       UPDATE attempts
          SET status = 'submitted',
              submitted_at = now(),
              score = s.score,
              tab_switches = $3
         FROM s, m
        WHERE attempts.id = $1
       RETURNING attempts.score, m.max_score`,
      [attemptId, quizId, tabSwitches]
    );

    await client.query('COMMIT');
    return {
      score: Number(result.rows[0].score),
      maxScore: Number(result.rows[0].max_score),
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------------
// Feature 2: runSimilarity
//
// The whole check is the PL/pgSQL function public.run_detection in
// database/05_logic.sql (permission check, lock, scoring, flags, audit, all
// in one transaction). The app calls it with supabase.rpc(); when the
// Supabase keys are not set (local development) it calls the same function
// through the pg pool.
//
// Input: quizId, actorId (the teacher or admin pressing the button)
// Returns: { pairsChecked: number, pairsFlagged: number, via: 'supabase.rpc' | 'pg' }
// ---------------------------------------------------------------------
export async function runSimilarity(quizId, actorId) {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.rpc('run_detection', { p_quiz_id: quizId, p_actor_id: actorId });
    if (error) throw rpcError(error);
    return { ...data, via: 'supabase.rpc' };
  }
  try {
    const { rows } = await query('select public.run_detection($1, $2) as result', [quizId, actorId]);
    return { ...rows[0].result, via: 'pg' };
  } catch (err) {
    throw rpcError(err);
  }
}

function rpcError(err) {
  const e = new Error(err.message || 'Copy check failed.');
  if (err.code === '42501') e.status = 403;
  else if (err.code === 'P0002') e.status = 404;
  return e;
}

// ---------------------------------------------------------------------
// Feature 3: getFlaggedPairs
//
// Input: quizId (number)
// Returns an array (highest overall_score first) of:
//   { flag_id, status, overall_score, text_similarity, same_wrong_mcq,
//     student_a, student_b, score_a, score_b, seconds_a, seconds_b,
//     tab_switches_a, tab_switches_b }
// ---------------------------------------------------------------------
export async function getFlaggedPairs(quizId) {
  const { rows } = await query(
    `SELECT f.id            AS flag_id,
            f.status,
            s.overall_score,
            s.text_similarity,
            s.same_wrong_mcq,
            ua.name         AS student_a,
            ub.name         AS student_b,
            a.score         AS score_a,
            b.score         AS score_b,
            (SELECT coalesce(sum(time_spent_seconds), 0) FROM answers WHERE attempt_id = a.id)::int AS seconds_a,
            (SELECT coalesce(sum(time_spent_seconds), 0) FROM answers WHERE attempt_id = b.id)::int AS seconds_b,
            a.tab_switches  AS tab_switches_a,
            b.tab_switches  AS tab_switches_b
       FROM flags f
       JOIN similarity_results s ON s.id = f.similarity_id
       JOIN attempts a ON a.id = s.attempt_a_id
       JOIN attempts b ON b.id = s.attempt_b_id
       JOIN users ua   ON ua.id = a.student_id
       JOIN users ub   ON ub.id = b.student_id
      WHERE f.quiz_id = $1
      ORDER BY s.overall_score DESC, f.id`,
    [quizId]
  );
  const num = (v) => (v === null ? null : Number(v));
  return rows.map((r) => ({
    ...r,
    overall_score: Number(r.overall_score),
    text_similarity: Number(r.text_similarity),
    score_a: num(r.score_a),
    score_b: num(r.score_b),
  }));
}

// ---------------------------------------------------------------------
// Feature 3: getPairComparison
//
// Input: flagId (number)
// Returns null if the flag does not exist, otherwise
//   { flag: {...}, a: {...}, b: {...}, questions: [...] }
//   flag: { id, status, note, quiz_id, quiz_title, overall_score, text_similarity,
//           same_wrong_mcq, levenshtein_distance, reviewed_by_name, reviewed_at }
//   a, b: { attempt_id, student_name, score, total_seconds, tab_switches, submitted_at }
//   questions: [{ question_id, position, kind, prompt, answer_a, answer_b,
//                 seconds_a, seconds_b, correct_a, correct_b, similarity }]
// ---------------------------------------------------------------------
export async function getPairComparison(flagId) {
  const num = (v) => (v === null || v === undefined ? null : Number(v));

  // 1. The flag with its similarity numbers, quiz title and reviewer.
  const f = await query(
    `SELECT f.id, f.status, f.note, f.quiz_id, f.reviewed_at,
            z.title  AS quiz_title,
            r.name   AS reviewed_by_name,
            s.overall_score, s.text_similarity, s.same_wrong_mcq,
            s.levenshtein_distance, s.attempt_a_id, s.attempt_b_id
       FROM flags f
       JOIN similarity_results s ON s.id = f.similarity_id
       JOIN quizzes z            ON z.id = f.quiz_id
       LEFT JOIN users r         ON r.id = f.reviewed_by
      WHERE f.id = $1`,
    [flagId]
  );
  if (f.rows.length === 0) return null;
  const row = f.rows[0];

  // 2. Both attempts with student name and total time.
  const att = await query(
    `SELECT a.id AS attempt_id, u.name AS student_name, a.score,
            a.tab_switches, a.submitted_at,
            (SELECT coalesce(sum(time_spent_seconds), 0)
               FROM answers WHERE attempt_id = a.id)::int AS total_seconds
       FROM attempts a
       JOIN users u ON u.id = a.student_id
      WHERE a.id IN ($1, $2)`,
    [row.attempt_a_id, row.attempt_b_id]
  );
  const pick = (id) => {
    const r = att.rows.find((x) => x.attempt_id === id);
    return { ...r, score: num(r.score) };
  };

  // 3. Every question with both answers side by side. LEFT JOIN keeps
  //    questions that one student left blank.
  const qs = await query(
    `SELECT q.id AS question_id, q.position, q.kind, q.prompt,
            CASE WHEN q.kind = 'mcq' THEN oa.body ELSE xa.answer_text END AS answer_a,
            CASE WHEN q.kind = 'mcq' THEN ob.body ELSE xb.answer_text END AS answer_b,
            xa.time_spent_seconds AS seconds_a,
            xb.time_spent_seconds AS seconds_b,
            xa.is_correct         AS correct_a,
            xb.is_correct         AS correct_b,
            CASE WHEN q.kind = 'text'
                  AND xa.normalized_text IS NOT NULL
                  AND xb.normalized_text IS NOT NULL
                 THEN similarity(xa.normalized_text, xb.normalized_text)
            END                   AS similarity
       FROM questions q
       LEFT JOIN answers xa ON xa.question_id = q.id AND xa.attempt_id = $1
       LEFT JOIN options oa ON oa.id = xa.option_id
       LEFT JOIN answers xb ON xb.question_id = q.id AND xb.attempt_id = $2
       LEFT JOIN options ob ON ob.id = xb.option_id
      WHERE q.quiz_id = $3
      ORDER BY q.position`,
    [row.attempt_a_id, row.attempt_b_id, row.quiz_id]
  );

  return {
    flag: {
      id: row.id,
      status: row.status,
      note: row.note,
      quiz_id: row.quiz_id,
      quiz_title: row.quiz_title,
      overall_score: Number(row.overall_score),
      text_similarity: Number(row.text_similarity),
      same_wrong_mcq: row.same_wrong_mcq,
      levenshtein_distance: row.levenshtein_distance,
      reviewed_by_name: row.reviewed_by_name,
      reviewed_at: row.reviewed_at,
    },
    a: pick(row.attempt_a_id),
    b: pick(row.attempt_b_id),
    questions: qs.rows.map((q) => ({ ...q, similarity: num(q.similarity) })),
  };
}
