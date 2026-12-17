-- =====================================================================
-- Cheatchecker: Online Quiz Platform with Automated Cheating Detection
-- Advance Database Systems, UMT Lahore
--
-- Run this whole file once in Supabase -> SQL Editor.
-- WARNING: it drops and recreates the 12 tables (all data is lost).
-- After this, run db/your_part.sql (your trigger), then db/seed.sql
-- (or `npm run seed`) for the demo data.
-- =====================================================================

-- Extensions used by the similarity engine
create extension if not exists pg_trgm;        -- similarity(), %, gin_trgm_ops
create extension if not exists fuzzystrmatch;  -- levenshtein()

drop table if exists appeals, audit_log, flags, similarity_results, answers, attempts,
  options, questions, quizzes, enrollments, courses, users cascade;

-- 1. users: teachers, students and department / exam admins
create table users (
  id             integer generated always as identity primary key,
  email          text not null unique,
  name           text not null,
  role           text not null check (role in ('teacher', 'student', 'admin')),
  password_hash  text not null,              -- format: scrypt$<salt hex>$<hash hex>
  created_at     timestamptz not null default now()
);

-- 2. courses: owned by one teacher
create table courses (
  id          integer generated always as identity primary key,
  code        text not null,
  title       text not null,
  teacher_id  integer not null references users(id) on delete restrict,
  created_at  timestamptz not null default now(),
  unique (teacher_id, code)
);

-- 3. enrollments: which students are in which course (M:N)
create table enrollments (
  course_id    integer not null references courses(id) on delete cascade,
  student_id   integer not null references users(id) on delete cascade,
  enrolled_at  timestamptz not null default now(),
  primary key (course_id, student_id)
);

-- 4. quizzes: similarity_threshold is the teacher's cut-off (0..1)
create table quizzes (
  id                    integer generated always as identity primary key,
  course_id             integer not null references courses(id) on delete cascade,
  title                 text not null,
  description           text not null default '',
  similarity_threshold  numeric(3,2) not null default 0.60
                          check (similarity_threshold between 0 and 1),
  time_limit_minutes    integer check (time_limit_minutes is null or time_limit_minutes > 0),
  is_open               boolean not null default true,
  created_by            integer not null references users(id),
  created_at            timestamptz not null default now()
);

-- 5. questions: 'mcq' (graded automatically) or 'text' (written answer)
create table questions (
  id        integer generated always as identity primary key,
  quiz_id   integer not null references quizzes(id) on delete cascade,
  position  integer not null,
  kind      text not null check (kind in ('mcq', 'text')),
  prompt    text not null,
  marks     integer not null default 1 check (marks >= 0),
  unique (quiz_id, position)
);

-- 6. options: choices of an MCQ, exactly one should be correct
create table options (
  id           integer generated always as identity primary key,
  question_id  integer not null references questions(id) on delete cascade,
  position     integer not null,
  body         text not null,
  is_correct   boolean not null default false,
  unique (question_id, position),
  unique (id, question_id)            -- lets answers check option belongs to question
);

-- 7. attempts: one attempt per student per quiz
create table attempts (
  id            integer generated always as identity primary key,
  quiz_id       integer not null references quizzes(id) on delete cascade,
  student_id    integer not null references users(id) on delete cascade,
  status        text not null default 'in_progress'
                  check (status in ('in_progress', 'submitted')),
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  score         numeric(6,2),
  tab_switches  integer not null default 0 check (tab_switches >= 0),
  unique (quiz_id, student_id),
  check ((status = 'submitted') = (submitted_at is not null))
);

-- 8. answers: one row per question per attempt
--    normalized_text is filled by YOUR trigger (db/your_part.sql)
create table answers (
  id                  integer generated always as identity primary key,
  attempt_id          integer not null references attempts(id) on delete cascade,
  question_id         integer not null references questions(id) on delete cascade,
  option_id           integer,
  answer_text         text,
  normalized_text     text,
  time_spent_seconds  integer not null default 0 check (time_spent_seconds >= 0),
  is_correct          boolean,
  answered_at         timestamptz not null default now(),
  unique (attempt_id, question_id),
  foreign key (option_id, question_id) references options(id, question_id)
);

-- 9. similarity_results: one row per compared pair of attempts
create table similarity_results (
  id                    integer generated always as identity primary key,
  quiz_id               integer not null references quizzes(id) on delete cascade,
  attempt_a_id          integer not null references attempts(id) on delete cascade,
  attempt_b_id          integer not null references attempts(id) on delete cascade,
  same_wrong_mcq        integer not null default 0,        -- identical WRONG options
  text_similarity       numeric(5,4) not null default 0,   -- pg_trgm similarity, 0..1
  levenshtein_distance  integer,                           -- edit distance (smaller = closer)
  overall_score         numeric(5,4) not null default 0,   -- the number compared with the threshold
  computed_at           timestamptz not null default now(),
  check (attempt_a_id < attempt_b_id),                     -- store each pair once
  unique (attempt_a_id, attempt_b_id)
);

-- 10. flags: pairs above the threshold, waiting for the teacher's decision
create table flags (
  id             integer generated always as identity primary key,
  similarity_id  integer not null unique references similarity_results(id) on delete cascade,
  quiz_id        integer not null references quizzes(id) on delete cascade,
  status         text not null default 'pending'
                   check (status in ('pending', 'confirmed', 'dismissed')),
  note           text,
  reviewed_by    integer references users(id),
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now()
);

-- 11. audit_log: who did what, and when
create table audit_log (
  id          bigint generated always as identity primary key,
  actor_id    integer references users(id) on delete set null,
  action      text not null,
  entity      text,
  entity_id   integer,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- 12. appeals: a student challenges a confirmed copying decision
create table appeals (
  id           integer generated always as identity primary key,
  flag_id      integer not null references flags(id) on delete cascade,
  student_id   integer not null references users(id) on delete cascade,
  reason       text not null check (char_length(btrim(reason)) between 20 and 2000),
  status       text not null default 'open'
                 check (status in ('open', 'accepted', 'rejected')),
  response     text,                                   -- teacher's reply
  decided_by   integer references users(id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  unique (flag_id, student_id),                        -- one challenge per student per flag
  check ((status = 'open') = (decided_at is null))
);

-- Indexes
create index answers_normalized_trgm_idx on answers using gin (normalized_text gin_trgm_ops);
create index answers_question_idx        on answers (question_id);
create index attempts_quiz_idx           on attempts (quiz_id);
create index enrollments_student_idx     on enrollments (student_id);
create index similarity_quiz_idx         on similarity_results (quiz_id);
create index flags_quiz_status_idx       on flags (quiz_id, status);
create index appeals_flag_idx            on appeals (flag_id);
create index appeals_student_idx         on appeals (student_id);
create index audit_created_idx           on audit_log (created_at desc);
