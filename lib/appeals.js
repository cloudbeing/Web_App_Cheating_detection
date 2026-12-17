// Feature: a student can challenge (appeal) a confirmed copying decision.
//
// Flow:
//   1. Teacher confirms a flagged pair            -> flags.status = 'confirmed'
//   2. Both students in the pair now see it        -> listStudentFlags
//   3. A student writes why they did not copy      -> createAppeal   (appeals.status = 'open')
//   4. Teacher reads it next to the answers        -> listAppealsForFlag
//   5. Teacher accepts or rejects                  -> decideAppeal
//        accepted: appeal 'accepted' AND flag set to 'dismissed' (same transaction)
//        rejected: appeal 'rejected', flag stays 'confirmed'
// Every step writes to audit_log.
import { query, getClient } from './db';
import { logAudit } from './data';

export class AppealError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const num = (v) => (v === null || v === undefined ? null : Number(v));

// Flags the teacher has confirmed (or later dismissed after an appeal) on this
// student's work. The other student's name and answers are NOT returned:
// a student only sees their own side.
export async function listStudentFlags(studentId) {
  const { rows } = await query(
    `SELECT f.id            AS flag_id,
            f.status,
            f.note,
            f.reviewed_at,
            z.id            AS quiz_id,
            z.title         AS quiz_title,
            c.code          AS course_code,
            s.overall_score,
            s.text_similarity,
            s.same_wrong_mcq,
            ap.id           AS appeal_id,
            ap.status       AS appeal_status,
            ap.reason       AS appeal_reason,
            ap.response     AS appeal_response,
            ap.created_at   AS appeal_created_at,
            ap.decided_at   AS appeal_decided_at
       FROM flags f
       JOIN similarity_results s ON s.id = f.similarity_id
       JOIN attempts a ON a.id IN (s.attempt_a_id, s.attempt_b_id) AND a.student_id = $1
       JOIN quizzes z  ON z.id = f.quiz_id
       JOIN courses c  ON c.id = z.course_id
       LEFT JOIN appeals ap ON ap.flag_id = f.id AND ap.student_id = $1
      WHERE f.status = 'confirmed' OR ap.id IS NOT NULL
      ORDER BY f.reviewed_at DESC NULLS LAST, f.id DESC`,
    [studentId]
  );
  return rows.map((r) => ({
    ...r,
    overall_score: num(r.overall_score),
    text_similarity: num(r.text_similarity),
  }));
}

export async function getStudentFlag(flagId, studentId) {
  const list = await listStudentFlags(studentId);
  const flag = list.find((f) => f.flag_id === flagId);
  if (!flag) return null;

  // Only this student's own answers, with the per-question similarity number.
  const { rows } = await query(
    `SELECT q.id AS question_id, q.position, q.kind, q.prompt,
            CASE WHEN q.kind = 'mcq' THEN o.body ELSE mine.answer_text END AS my_answer,
            mine.is_correct,
            CASE WHEN q.kind = 'text'
                  AND mine.normalized_text IS NOT NULL
                  AND other.normalized_text IS NOT NULL
                 THEN similarity(mine.normalized_text, other.normalized_text)
            END AS similarity,
            (q.kind = 'mcq' AND mine.option_id = other.option_id AND mine.is_correct = false) AS same_wrong
       FROM flags f
       JOIN similarity_results s ON s.id = f.similarity_id
       JOIN attempts me    ON me.id IN (s.attempt_a_id, s.attempt_b_id) AND me.student_id = $2
       JOIN attempts them  ON them.id IN (s.attempt_a_id, s.attempt_b_id) AND them.id <> me.id
       JOIN questions q    ON q.quiz_id = f.quiz_id
       LEFT JOIN answers mine  ON mine.attempt_id = me.id   AND mine.question_id = q.id
       LEFT JOIN answers other ON other.attempt_id = them.id AND other.question_id = q.id
       LEFT JOIN options o     ON o.id = mine.option_id
      WHERE f.id = $1
      ORDER BY q.position`,
    [flagId, studentId]
  );
  return { ...flag, questions: rows.map((r) => ({ ...r, similarity: num(r.similarity) })) };
}

export async function createAppeal({ flagId, studentId, reason }) {
  const text = String(reason || '').trim();
  if (text.length < 20) throw new AppealError('Please explain in at least 20 characters.', 400);
  if (text.length > 2000) throw new AppealError('Please keep it under 2000 characters.', 400);

  const client = await getClient();
  try {
    await client.query('BEGIN');
    // Lock the flag so a teacher decision and an appeal cannot cross.
    // The join proves this student is one of the two in the pair.
    const { rows } = await client.query(
      `SELECT f.id, f.status
         FROM flags f
         JOIN similarity_results s ON s.id = f.similarity_id
         JOIN attempts a ON a.id IN (s.attempt_a_id, s.attempt_b_id) AND a.student_id = $2
        WHERE f.id = $1
          FOR UPDATE OF f`,
      [flagId, studentId]
    );
    if (!rows.length) throw new AppealError('Flag not found.', 404);
    if (rows[0].status !== 'confirmed') {
      throw new AppealError('Only a confirmed decision can be challenged.', 409);
    }
    const ins = await client.query(
      `INSERT INTO appeals (flag_id, student_id, reason)
       VALUES ($1, $2, $3)
       ON CONFLICT (flag_id, student_id) DO NOTHING
       RETURNING id, status, created_at`,
      [flagId, studentId, text]
    );
    if (!ins.rows.length) throw new AppealError('You have already challenged this decision.', 409);
    await logAudit(
      { actorId: studentId, action: 'appeal_created', entity: 'flag', entityId: flagId, details: { appeal_id: ins.rows[0].id } },
      client
    );
    await client.query('COMMIT');
    return ins.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function listAppealsForFlag(flagId) {
  const { rows } = await query(
    `SELECT ap.id, ap.status, ap.reason, ap.response, ap.created_at, ap.decided_at,
            u.name AS student_name, d.name AS decided_by_name
       FROM appeals ap
       JOIN users u      ON u.id = ap.student_id
       LEFT JOIN users d ON d.id = ap.decided_by
      WHERE ap.flag_id = $1
      ORDER BY ap.created_at`,
    [flagId]
  );
  return rows;
}

// Open appeals per flag for one quiz: { [flag_id]: count }
export async function openAppealCounts(quizId) {
  const { rows } = await query(
    `SELECT ap.flag_id, count(*)::int AS n
       FROM appeals ap JOIN flags f ON f.id = ap.flag_id
      WHERE f.quiz_id = $1 AND ap.status = 'open'
      GROUP BY ap.flag_id`,
    [quizId]
  );
  return Object.fromEntries(rows.map((r) => [r.flag_id, r.n]));
}

export async function decideAppeal({ appealId, session, decision, response }) {
  if (!['accepted', 'rejected'].includes(decision)) throw new AppealError('Decision must be accepted or rejected.', 400);
  const reply = String(response || '').trim().slice(0, 2000) || null;

  const client = await getClient();
  try {
    await client.query('BEGIN');
    // Lock the appeal; check the teacher owns the course (admins may decide any).
    const { rows } = await client.query(
      `SELECT ap.id, ap.status, ap.flag_id
         FROM appeals ap
         JOIN flags f   ON f.id = ap.flag_id
         JOIN quizzes z ON z.id = f.quiz_id
         JOIN courses c ON c.id = z.course_id
        WHERE ap.id = $1 AND ($3 OR c.teacher_id = $2)
          FOR UPDATE OF ap`,
      [appealId, session.uid, session.role === 'admin']
    );
    if (!rows.length) throw new AppealError('Challenge not found.', 404);
    if (rows[0].status !== 'open') throw new AppealError('This challenge was already decided.', 409);
    const flagId = rows[0].flag_id;

    await client.query(
      `UPDATE appeals
          SET status = $2, response = $3, decided_by = $4, decided_at = now()
        WHERE id = $1`,
      [appealId, decision, reply, session.uid]
    );
    if (decision === 'accepted') {
      // The student convinced the teacher: clear the copying decision too.
      await client.query(
        `UPDATE flags
            SET status = 'dismissed', reviewed_by = $2, reviewed_at = now(),
                note = concat_ws(E'\\n', note, 'Cleared after the student''s challenge.')
          WHERE id = $1`,
        [flagId, session.uid]
      );
    }
    await logAudit(
      { actorId: session.uid, action: `appeal_${decision}`, entity: 'flag', entityId: flagId, details: { appeal_id: appealId } },
      client
    );
    await client.query('COMMIT');
    return { id: appealId, status: decision, flagId };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export { num as toNumber };
