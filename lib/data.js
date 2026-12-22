// Plain lookups and inserts used by the pages and API routes.
// The graded queries (submit, similarity, flagged pairs, comparison) are in lib/queries.js.
import { query, getClient } from './db';

const num = (v) => (v === null || v === undefined ? null : Number(v));

// ---------- users ----------

export async function findUserByEmail(email) {
  const { rows } = await query(
    'select id, email, name, role, password_hash from users where lower(email) = lower($1)',
    [String(email || '').trim()]
  );
  return rows[0] || null;
}

// ---------- audit ----------

export async function logAudit({ actorId, action, entity = null, entityId = null, details = {} }, client = null) {
  const sql = `insert into audit.audit_log (actor_id, action, entity, entity_id, details)
               values ($1, $2, $3, $4, $5::jsonb)`;
  const params = [actorId, action, entity, entityId, JSON.stringify(details)];
  return client ? client.query(sql, params) : query(sql, params);
}

export async function listAuditForQuiz(quizId, limit = 30) {
  const { rows } = await query(
    `select a.id, a.action, a.entity, a.entity_id, a.details, a.created_at, u.name as actor_name
       from audit.audit_log a
       left join users u on u.id = a.actor_id
      where (a.entity = 'quiz' and a.entity_id = $1)
         or (a.entity = 'flag' and a.entity_id in (select id from flags where quiz_id = $1))
         or (a.entity = 'attempt' and a.entity_id in (select id from attempts where quiz_id = $1))
      order by a.created_at desc
      limit $2`,
    [quizId, limit]
  );
  return rows;
}

export async function listAudit(limit = 100) {
  const { rows } = await query(
    `select a.id, a.action, a.entity, a.entity_id, a.details, a.created_at, u.name as actor_name, u.role as actor_role
       from audit.audit_log a left join users u on u.id = a.actor_id
      order by a.created_at desc limit $1`,
    [limit]
  );
  return rows;
}

// ---------- courses ----------

export async function listTeacherCourses(teacherId) {
  const { rows } = await query(
    `select c.id, c.code, c.title,
            (select count(*)::int from enrollments e where e.course_id = c.id) as students
       from courses c where c.teacher_id = $1 order by c.created_at`,
    [teacherId]
  );
  return rows;
}

export async function createCourse({ teacherId, code, title, studentEmails }) {
  const client = await getClient();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      'insert into courses (code, title, teacher_id) values ($1, $2, $3) returning id, code, title',
      [code, title, teacherId]
    );
    const course = rows[0];
    let enrolled = [];
    if (studentEmails.length) {
      const res = await client.query(
        `insert into enrollments (course_id, student_id)
         select $1, id from users where role = 'student' and lower(email) = any($2::text[])
         on conflict do nothing returning student_id`,
        [course.id, studentEmails.map((e) => e.toLowerCase())]
      );
      enrolled = res.rows;
    }
    await logAudit(
      { actorId: teacherId, action: 'create_course', entity: 'course', entityId: course.id, details: { code, enrolled: enrolled.length } },
      client
    );
    await client.query('commit');
    return { course, enrolled: enrolled.length, requested: studentEmails.length };
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// ---------- quizzes (teacher) ----------

export async function listTeacherQuizzes(teacherId) {
  const { rows } = await query(
    `select q.id, q.title, q.similarity_threshold, q.is_open, q.created_at,
            c.id as course_id, c.code as course_code, c.title as course_title,
            (select count(*)::int from attempts a where a.quiz_id = q.id and a.status = 'submitted') as submitted,
            (select count(*)::int from flags f where f.quiz_id = q.id and f.status = 'pending') as pending_flags,
            (select count(*)::int from appeals ap join flags f on f.id = ap.flag_id
              where f.quiz_id = q.id and ap.status = 'open') as open_appeals
       from quizzes q join courses c on c.id = q.course_id
      where c.teacher_id = $1
      order by c.code, q.created_at desc`,
    [teacherId]
  );
  return rows.map((r) => ({ ...r, similarity_threshold: num(r.similarity_threshold) }));
}

export async function createQuiz({ teacherId, courseId, title, description, threshold, timeLimit, questions }) {
  const client = await getClient();
  try {
    await client.query('begin');
    const own = await client.query('select 1 from courses where id = $1 and teacher_id = $2', [courseId, teacherId]);
    if (!own.rowCount) throw Object.assign(new Error('Course not found.'), { status: 404 });

    const { rows } = await client.query(
      `insert into quizzes (course_id, title, description, similarity_threshold, time_limit_minutes, created_by)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [courseId, title, description, threshold, timeLimit, teacherId]
    );
    const quizId = rows[0].id;

    for (const [i, q] of questions.entries()) {
      const qr = await client.query(
        'insert into questions (quiz_id, position, kind, prompt, marks) values ($1, $2, $3, $4, $5) returning id',
        [quizId, i + 1, q.kind, q.prompt, q.marks]
      );
      if (q.kind === 'mcq') {
        for (const [j, opt] of q.options.entries()) {
          await client.query(
            'insert into options (question_id, position, body, is_correct) values ($1, $2, $3, $4)',
            [qr.rows[0].id, j + 1, opt.body, j === q.correct]
          );
        }
      }
    }
    await logAudit(
      { actorId: teacherId, action: 'create_quiz', entity: 'quiz', entityId: quizId, details: { title, questions: questions.length } },
      client
    );
    await client.query('commit');
    return quizId;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// Teachers see only their own quizzes; admins see all.
export async function getQuizForStaff(quizId, session) {
  const { rows } = await query(
    `select q.id, q.title, q.description, q.similarity_threshold, q.time_limit_minutes, q.is_open,
            c.id as course_id, c.code as course_code, c.title as course_title, c.teacher_id,
            (select count(*)::int from questions where quiz_id = q.id) as question_count,
            (select coalesce(sum(marks), 0)::int from questions where quiz_id = q.id and kind = 'mcq') as mcq_marks
       from quizzes q join courses c on c.id = q.course_id
      where q.id = $1`,
    [quizId]
  );
  const quiz = rows[0];
  if (!quiz) return null;
  if (session.role !== 'admin' && quiz.teacher_id !== session.uid) return null;
  return { ...quiz, similarity_threshold: num(quiz.similarity_threshold) };
}

export async function updateQuizSettings({ quizId, session, threshold, isOpen }) {
  const quiz = await getQuizForStaff(quizId, session);
  if (!quiz) return null;
  await query(
    'update quizzes set similarity_threshold = coalesce($2, similarity_threshold), is_open = coalesce($3, is_open) where id = $1',
    [quizId, threshold, isOpen]
  );
  await logAudit({
    actorId: session.uid,
    action: 'update_quiz',
    entity: 'quiz',
    entityId: quizId,
    details: { threshold, is_open: isOpen },
  });
  return true;
}

export async function listAttemptsForQuiz(quizId) {
  const { rows } = await query(
    `select a.id, a.status, a.score, a.started_at, a.submitted_at, a.tab_switches,
            u.name as student_name, u.email as student_email,
            (select coalesce(sum(time_spent_seconds), 0)::int from answers where attempt_id = a.id) as total_seconds
       from attempts a join users u on u.id = a.student_id
      where a.quiz_id = $1
      order by a.submitted_at nulls last, u.name`,
    [quizId]
  );
  return rows.map((r) => ({ ...r, score: num(r.score) }));
}

// ---------- quizzes (student) ----------

export async function listStudentQuizzes(studentId) {
  const { rows } = await query(
    `select q.id, q.title, q.time_limit_minutes, q.is_open,
            c.code as course_code, c.title as course_title,
            a.id as attempt_id, a.status as attempt_status, a.score,
            (select coalesce(sum(marks), 0)::int from questions where quiz_id = q.id and kind = 'mcq') as mcq_marks
       from enrollments e
       join courses c on c.id = e.course_id
       join quizzes q on q.course_id = c.id
       left join attempts a on a.quiz_id = q.id and a.student_id = e.student_id
      where e.student_id = $1
      order by c.code, q.created_at desc`,
    [studentId]
  );
  return rows.map((r) => ({ ...r, score: num(r.score) }));
}

export async function getQuizForStudent(quizId, studentId) {
  const { rows } = await query(
    `select q.id, q.title, q.description, q.time_limit_minutes, q.is_open,
            c.code as course_code, c.title as course_title
       from quizzes q
       join courses c on c.id = q.course_id
       join enrollments e on e.course_id = c.id and e.student_id = $2
      where q.id = $1`,
    [quizId, studentId]
  );
  const quiz = rows[0];
  if (!quiz) return null;
  const qs = await query(
    `select qu.id, qu.position, qu.kind, qu.prompt, qu.marks,
            coalesce(json_agg(json_build_object('id', o.id, 'body', o.body) order by o.position)
                     filter (where o.id is not null), '[]') as options
       from questions qu left join options o on o.question_id = qu.id
      where qu.quiz_id = $1
      group by qu.id
      order by qu.position`,
    [quizId]
  );
  // is_correct is deliberately NOT sent to the student's browser.
  return { ...quiz, questions: qs.rows };
}

// Creates the attempt the first time the student opens the quiz.
export async function startAttempt(quizId, studentId) {
  await query(
    `insert into attempts (quiz_id, student_id) values ($1, $2)
     on conflict (quiz_id, student_id) do nothing`,
    [quizId, studentId]
  );
  const { rows } = await query(
    `select id, status, score, started_at, submitted_at, tab_switches
       from attempts where quiz_id = $1 and student_id = $2`,
    [quizId, studentId]
  );
  return rows[0] ? { ...rows[0], score: num(rows[0].score) } : null;
}

export async function getAttemptForStudent(attemptId, studentId) {
  const { rows } = await query(
    'select id, quiz_id, status from attempts where id = $1 and student_id = $2',
    [attemptId, studentId]
  );
  return rows[0] || null;
}

// ---------- flags ----------

export async function getFlagQuizId(flagId) {
  const { rows } = await query('select quiz_id from flags where id = $1', [flagId]);
  return rows[0]?.quiz_id ?? null;
}

// Teacher confirms or dismisses a flagged pair. Update + audit in one transaction.
export async function reviewFlag({ flagId, session, decision, note }) {
  const client = await getClient();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `update flags f
          set status = $2, note = $3, reviewed_by = $4, reviewed_at = now()
         from quizzes q join courses c on c.id = q.course_id
        where f.id = $1 and q.id = f.quiz_id and ($5 or c.teacher_id = $4)
        returning f.id, f.status`,
      [flagId, decision, note || null, session.uid, session.role === 'admin']
    );
    if (!rows.length) {
      await client.query('rollback');
      return null;
    }
    await logAudit(
      { actorId: session.uid, action: `flag_${decision}`, entity: 'flag', entityId: flagId, details: { note: note || '' } },
      client
    );
    await client.query('commit');
    return rows[0];
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// ---------- admin ----------

export async function adminOverview() {
  const users = await query(
    `select role, count(*)::int as n from users group by role order by role`
  );
  const quizzes = await query(
    `select q.id, q.title, c.code as course_code, u.name as teacher_name,
            (select count(*)::int from attempts a where a.quiz_id = q.id and a.status = 'submitted') as submitted,
            (select count(*)::int from flags f where f.quiz_id = q.id and f.status = 'pending') as pending_flags,
            (select count(*)::int from flags f where f.quiz_id = q.id and f.status = 'confirmed') as confirmed_flags,
            (select count(*)::int from appeals ap join flags f on f.id = ap.flag_id
              where f.quiz_id = q.id and ap.status = 'open') as open_appeals
       from quizzes q join courses c on c.id = q.course_id join users u on u.id = c.teacher_id
      order by q.created_at desc`
  );
  return { roles: users.rows, quizzes: quizzes.rows };
}
