// Reads the report views and the table function from database/04 and 05.
// Filtering by teacher and quiz happens in SQL (WHERE on the view).
// teacherId = null means "all teachers" (exam office / admin).
import { query } from './db';

const num = (v) => (v === null || v === undefined ? null : Number(v));
const owner = (session) => (session.role === 'admin' ? null : session.uid);

export async function quizOverview(session) {
  const { rows } = await query(
    `select * from analytics.v_quiz_overview
      where ($1::int is null or teacher_id = $1)
      order by quiz_id`,
    [owner(session)]
  );
  return rows.map((r) => ({ ...r, avg_score: num(r.avg_score), submitted: Number(r.submitted),
    flags_total: Number(r.flags_total), flags_confirmed: Number(r.flags_confirmed) }));
}

export async function studentResults(session, quizId) {
  const { rows } = await query(
    `select student_name, attempt_status, score, tab_switches
       from analytics.v_student_results
      where quiz_id = $2 and ($1::int is null or teacher_id = $1)
      order by score desc, student_name`,
    [owner(session), quizId]
  );
  return rows.map((r) => ({ ...r, score: num(r.score) }));
}

export async function sharedWrongAnswers(session, quizId) {
  const { rows } = await query(
    `select student_a, student_b, same_wrong_answers
       from analytics.v_shared_wrong_answers
      where quiz_id = $2 and ($1::int is null or teacher_id = $1)
      order by same_wrong_answers desc, student_a`,
    [owner(session), quizId]
  );
  return rows.map((r) => ({ ...r, same_wrong_answers: Number(r.same_wrong_answers) }));
}

export async function enrolmentVsAttempts(session, quizId) {
  const { rows } = await query(
    `select student_name, situation
       from analytics.v_enrolment_vs_attempts
      where quiz_id = $2 and ($1::int is null or teacher_id = $1)
      order by situation, student_name`,
    [owner(session), quizId]
  );
  return rows;
}

// Table-valued PL/pgSQL function (05_logic.sql)
export async function pairReport(quizId) {
  const { rows } = await query('select * from public.quiz_pair_report($1)', [quizId]);
  return rows.map((r) => ({ ...r, overall_score: num(r.overall_score), text_similarity: num(r.text_similarity) }));
}

export async function studentsPending(session) {
  const { rows } = await query(
    `select quiz_id, quiz_title, student_name, email
       from analytics.v_students_pending
      where ($1::int is null or teacher_id = $1)
      order by quiz_id, student_name`,
    [owner(session)]
  );
  return rows;
}

export async function questionDifficulty(session, quizId) {
  const { rows } = await query(
    `select position, kind, prompt, answered, correct, percent_correct
       from analytics.v_question_difficulty
      where quiz_id = $2 and ($1::int is null or teacher_id = $1)
      order by position`,
    [owner(session), quizId]
  );
  return rows.map((r) => ({ ...r, answered: Number(r.answered), correct: Number(r.correct),
    percent_correct: num(r.percent_correct) }));
}

export async function copyGroups(session) {
  const { rows } = await query(
    `select quiz_id, quiz_title, group_id, group_size, students
       from analytics.v_copy_groups
      where ($1::int is null or teacher_id = $1)
      order by quiz_id, group_size desc`,
    [owner(session)]
  );
  return rows.map((r) => ({ ...r, group_size: Number(r.group_size) }));
}
