// =====================================================================
// lib/queries.js  -- WRITTEN BY THE STUDENT (graded part)
//
// The four functions below are the database queries for features 1-3.
// They throw TodoError until you write them; the pages then show
// "Query not written yet". Each comment states the input and the EXACT
// shape the pages and API routes expect back. Keep the shapes (or change
// the pages too).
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
// eslint-disable-next-line no-unused-vars
import { query, getClient } from './db';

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
// eslint-disable-next-line no-unused-vars
export async function submitAttempt({ attemptId, studentId, answers, tabSwitches }) {
  throw new TodoError('submitAttempt');
}

// ---------------------------------------------------------------------
// Feature 2: runSimilarity
//
// Input: quizId (number)
//
// Must:
//   - compare every PAIR of submitted attempts of this quiz once
//     (store the pair with attempt_a_id < attempt_b_id)
//   - count MCQ questions where both picked the SAME WRONG option
//   - compare written answers using normalized_text with pg_trgm similarity()
//     (and fuzzystrmatch levenshtein() for the edit distance)
//   - combine these into overall_score between 0 and 1 (your formula,
//     be ready to explain it)
//   - write the results into similarity_results (re-running must not
//     create duplicate rows and must not lose a teacher's earlier review)
//   - insert into flags every pair whose overall_score >= the quiz's
//     similarity_threshold and that is not flagged yet
//
// Returns:
//   { pairsChecked: number, pairsFlagged: number }
//   pairsChecked = pairs written to similarity_results in this run
//   pairsFlagged = flags NEWLY created in this run
// ---------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
export async function runSimilarity(quizId) {
  throw new TodoError('runSimilarity');
}

// ---------------------------------------------------------------------
// Feature 3: getFlaggedPairs
//
// Input: quizId (number)
//
// Returns an array (highest overall_score first) of:
//   {
//     flag_id:          number,
//     status:           'pending' | 'confirmed' | 'dismissed',
//     overall_score:    number,   // 0..1
//     text_similarity:  number,   // 0..1
//     same_wrong_mcq:   number,
//     student_a:        string,   // name of attempt A's student
//     student_b:        string,
//     score_a:          number | null,  // attempts.score
//     score_b:          number | null,
//     seconds_a:        number,   // total time_spent_seconds of attempt A
//     seconds_b:        number,
//     tab_switches_a:   number,
//     tab_switches_b:   number
//   }
// Return [] when nothing is flagged.
// ---------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
export async function getFlaggedPairs(quizId) {
  throw new TodoError('getFlaggedPairs');
}

// ---------------------------------------------------------------------
// Feature 3: getPairComparison
//
// Input: flagId (number)
//
// Returns null if the flag does not exist, otherwise:
//   {
//     flag: {
//       id: number, status: string, note: string | null,
//       quiz_id: number, quiz_title: string,
//       overall_score: number, text_similarity: number,
//       same_wrong_mcq: number, levenshtein_distance: number | null,
//       reviewed_by_name: string | null, reviewed_at: Date | null
//     },
//     a: { attempt_id: number, student_name: string, score: number | null,
//          total_seconds: number, tab_switches: number, submitted_at: Date },
//     b: { ...same keys as a },
//     questions: [            // every question of the quiz, by position
//       { question_id: number, position: number,
//         kind: 'mcq' | 'text', prompt: string,
//         answer_a: string | null,   // written text, or the chosen option's body
//         answer_b: string | null,
//         seconds_a: number | null,  seconds_b: number | null,
//         correct_a: boolean | null, correct_b: boolean | null,
//         similarity: number | null  // similarity() of the two normalized
//                                    // written answers, null for MCQ
//       }
//     ]
//   }
// ---------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
export async function getPairComparison(flagId) {
  throw new TodoError('getPairComparison');
}
