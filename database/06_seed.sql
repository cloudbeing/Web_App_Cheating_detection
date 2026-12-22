-- =====================================================================
-- 06_seed.sql  ·  Sample data for testing only
-- Every account's password is password123 (scrypt hash below).
-- Demo story for Quiz 1:
--   Ali and Fatima hand in the same written answer   -> flagged pair
--   Usman's answer is a light rewrite of Fatima's    -> joins their group
--   Hamza answers on his own                         -> not flagged
--   Zainab has not opened the quiz, Mariam is still writing
--   Bilal handed in, then left the course            -> FULL OUTER JOIN row
-- Press "Check for copying" on the quiz page to run the detection.
-- =====================================================================

insert into public.users (email, name, role, password_hash) values
  ('teacher@cheatchecker.test',  'Sana Malik',   'teacher', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('admin@cheatchecker.test',    'Exam Office',  'admin',   'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student1@cheatchecker.test', 'Ali Raza',     'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student2@cheatchecker.test', 'Fatima Noor',  'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student3@cheatchecker.test', 'Hamza Iqbal',  'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student4@cheatchecker.test', 'Zainab Tariq', 'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student5@cheatchecker.test', 'Usman Shah',   'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student6@cheatchecker.test', 'Mariam Aslam', 'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c'),
  ('student7@cheatchecker.test', 'Bilal Ahmed',  'student', 'scrypt$0702fe6a63a3d362194630ea3cee16b8$2b4cb5fc2110f0538a0ab12a68e53968623a01f63c6395e3c65532d5bcc979fc79c2e928389ef4604d3daf05d349d726d3d2581cf766baeab1ee6df780798c5c');

insert into public.courses (code, title, teacher_id)
select 'CS-3012', 'Advance Database Systems', id from public.users where email = 'teacher@cheatchecker.test';

insert into public.enrollments (course_id, student_id)
select c.id, u.id
  from public.courses c
  join public.users u on u.role = 'student' and u.email <> 'student7@cheatchecker.test'
 where c.code = 'CS-3012';

insert into public.quizzes (course_id, title, description, similarity_threshold, time_limit_minutes, created_by)
select c.id, v.title, v.descr, 0.60, v.mins, c.teacher_id
  from public.courses c
 cross join (values
   ('Quiz 1: Transactions and indexing', 'Answer all six questions. Written answers in your own words.', 20),
   ('Quiz 2: Views and functions',       'Two short questions on views and PL/pgSQL.',                  10)
 ) as v(title, descr, mins)
 where c.code = 'CS-3012';

insert into public.questions (quiz_id, position, kind, prompt, marks)
select z.id, v.pos, v.kind::public.question_kind, v.prompt, v.marks
  from public.quizzes z
  join (values
    ('Quiz 1: Transactions and indexing', 1, 'mcq',  'Which isolation level prevents dirty reads but still allows non-repeatable reads?', 1),
    ('Quiz 1: Transactions and indexing', 2, 'mcq',  'What does SELECT ... FOR UPDATE do inside a transaction?', 1),
    ('Quiz 1: Transactions and indexing', 3, 'mcq',  'Which index types can pg_trgm use to speed up similarity search?', 1),
    ('Quiz 1: Transactions and indexing', 4, 'mcq',  'Which ACID property guarantees that committed data survives a crash?', 1),
    ('Quiz 1: Transactions and indexing', 5, 'text', 'Explain why a quiz submission should run inside a single transaction.', 3),
    ('Quiz 1: Transactions and indexing', 6, 'text', 'What is the difference between a trigger and a stored procedure?', 3),
    ('Quiz 2: Views and functions',       1, 'mcq',  'What does a VIEW store?', 1),
    ('Quiz 2: Views and functions',       2, 'text', 'When would you use a table-valued function instead of a view?', 2)
  ) as v(quiz, pos, kind, prompt, marks) on v.quiz = z.title;

insert into public.options (question_id, position, body, is_correct)
select q.id, v.opt, v.body, v.ok
  from public.questions q
  join public.quizzes z on z.id = q.quiz_id
  join (values
    ('Quiz 1: Transactions and indexing', 1, 1, 'Read uncommitted', false),
    ('Quiz 1: Transactions and indexing', 1, 2, 'Read committed', true),
    ('Quiz 1: Transactions and indexing', 1, 3, 'Repeatable read', false),
    ('Quiz 1: Transactions and indexing', 1, 4, 'Serializable', false),
    ('Quiz 1: Transactions and indexing', 2, 1, 'Locks the selected rows until the transaction ends', true),
    ('Quiz 1: Transactions and indexing', 2, 2, 'Creates an index on the selected columns', false),
    ('Quiz 1: Transactions and indexing', 2, 3, 'Copies the rows into a temporary table', false),
    ('Quiz 1: Transactions and indexing', 2, 4, 'Commits the transaction immediately', false),
    ('Quiz 1: Transactions and indexing', 3, 1, 'B-tree only', false),
    ('Quiz 1: Transactions and indexing', 3, 2, 'GIN or GiST', true),
    ('Quiz 1: Transactions and indexing', 3, 3, 'Hash', false),
    ('Quiz 1: Transactions and indexing', 3, 4, 'BRIN', false),
    ('Quiz 1: Transactions and indexing', 4, 1, 'Atomicity', false),
    ('Quiz 1: Transactions and indexing', 4, 2, 'Consistency', false),
    ('Quiz 1: Transactions and indexing', 4, 3, 'Isolation', false),
    ('Quiz 1: Transactions and indexing', 4, 4, 'Durability', true),
    ('Quiz 2: Views and functions',       1, 1, 'A saved query, not the rows', true),
    ('Quiz 2: Views and functions',       1, 2, 'A copy of the rows', false),
    ('Quiz 2: Views and functions',       1, 3, 'An index', false)
  ) as v(quiz, pos, opt, body, ok) on v.quiz = z.title and v.pos = q.position;

-- attempts on Quiz 1 (score = marks of correct MCQs)
insert into public.attempts (quiz_id, student_id, status, started_at, submitted_at, score, tab_switches)
select z.id, u.id, v.status::public.attempt_status,
       now() - (v.mins_ago + 20) * interval '1 minute',
       case when v.status = 'submitted' then now() - v.mins_ago * interval '1 minute' end,
       v.score, v.tabs
  from public.quizzes z
  join (values
    ('student1@cheatchecker.test', 'submitted',   50, 2,    0),
    ('student2@cheatchecker.test', 'submitted',   48, 2,    3),
    ('student3@cheatchecker.test', 'submitted',   45, 4,    0),
    ('student5@cheatchecker.test', 'submitted',   40, 1,    2),
    ('student7@cheatchecker.test', 'submitted',   60, 3,    0),
    ('student6@cheatchecker.test', 'in_progress',  5, null, 0)
  ) as v(email, status, mins_ago, score, tabs) on true
  join public.users u on u.email = v.email
 where z.title = 'Quiz 1: Transactions and indexing';

-- answers: MCQs give the chosen option position, written ones give the text.
-- The trigger fills normalized_text.
insert into public.answers (attempt_id, question_id, option_id, answer_text, time_spent_seconds, is_correct)
select a.id, q.id, o.id, v.answer, v.secs, case when q.kind = 'mcq' then o.is_correct end
  from (values
    ('student1@cheatchecker.test', 1, 3, null, 20),
    ('student1@cheatchecker.test', 2, 1, null, 15),
    ('student1@cheatchecker.test', 3, 2, null, 12),
    ('student1@cheatchecker.test', 4, 2, null, 9),
    ('student1@cheatchecker.test', 5, null, 'A transaction makes the submission atomic: either all answers and the score are saved together, or nothing is saved. It also lets us lock the attempt row so a double submission is blocked.', 120),
    ('student1@cheatchecker.test', 6, null, 'A trigger runs automatically when a row changes. A stored procedure runs only when someone calls it.', 80),
    ('student2@cheatchecker.test', 1, 3, null, 5),
    ('student2@cheatchecker.test', 2, 1, null, 4),
    ('student2@cheatchecker.test', 3, 2, null, 3),
    ('student2@cheatchecker.test', 4, 2, null, 3),
    ('student2@cheatchecker.test', 5, null, 'a TRANSACTION makes the submission ATOMIC: Either all answers and the score are saved together, or nothing is saved.  it also lets us lock the attempt row so a double submission is blocked', 30),
    ('student2@cheatchecker.test', 6, null, 'Triggers fire on insert update delete; procedures are called with CALL.', 40),
    ('student3@cheatchecker.test', 1, 2, null, 25),
    ('student3@cheatchecker.test', 2, 1, null, 18),
    ('student3@cheatchecker.test', 3, 2, null, 20),
    ('student3@cheatchecker.test', 4, 4, null, 10),
    ('student3@cheatchecker.test', 5, null, 'If the server crashes halfway, a transaction rolls back the partial insert, so the student never ends up with half their answers stored and a wrong mark.', 150),
    ('student3@cheatchecker.test', 6, null, 'Triggers are tied to table events and cannot be called directly, while procedures are invoked explicitly and can manage transactions.', 95),
    ('student5@cheatchecker.test', 1, 3, null, 8),
    ('student5@cheatchecker.test', 2, 1, null, 7),
    ('student5@cheatchecker.test', 3, 1, null, 6),
    ('student5@cheatchecker.test', 4, 2, null, 5),
    ('student5@cheatchecker.test', 5, null, 'A transaction makes the submission atomic, either all the answers and the score are saved together or nothing is saved, and it locks the attempt row so a double submit is blocked.', 45),
    ('student5@cheatchecker.test', 6, null, 'Procedure is called by user, trigger is automatic on table change.', 30),
    ('student7@cheatchecker.test', 1, 2, null, 30),
    ('student7@cheatchecker.test', 2, 1, null, 14),
    ('student7@cheatchecker.test', 3, 3, null, 22),
    ('student7@cheatchecker.test', 4, 4, null, 11),
    ('student7@cheatchecker.test', 5, null, 'Grouping the inserts keeps the database consistent when something fails in the middle.', 70),
    ('student7@cheatchecker.test', 6, null, 'One reacts to data changes, the other is a routine you execute on purpose.', 60)
  ) as v(email, pos, opt, answer, secs)
  join public.users u     on u.email = v.email
  join public.quizzes z   on z.title = 'Quiz 1: Transactions and indexing'
  join public.attempts a  on a.quiz_id = z.id and a.student_id = u.id
  join public.questions q on q.quiz_id = z.id and q.position = v.pos
  left join public.options o on o.question_id = q.id and o.position = v.opt;

insert into audit.audit_log (actor_id, action, entity, entity_id, details)
select c.teacher_id, 'seed', 'quiz', z.id, '{"note": "demo data from database/06_seed.sql"}'::jsonb
  from public.quizzes z join public.courses c on c.id = z.course_id;
