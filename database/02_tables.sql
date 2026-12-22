-- =====================================================================
-- 02_tables.sql  ·  CREATE TABLE definitions
-- Primary keys, foreign keys (with ON DELETE rules), NOT NULL, DEFAULT.
-- Named CHECK and UNIQUE rules are added in 03_rules.sql.
-- =====================================================================

-- teachers, students and the exam office
create table public.users (
  id             integer generated always as identity primary key,
  email          text not null,
  name           text not null,
  role           public.user_role not null,
  password_hash  text not null,                      -- scrypt$<salt>$<hash>
  created_at     timestamptz not null default now()
);

-- a course belongs to one teacher
create table public.courses (
  id          integer generated always as identity primary key,
  code        text not null,
  title       text not null,
  teacher_id  integer not null references public.users(id) on delete restrict,
  created_at  timestamptz not null default now()
);

-- students in a course (many to many)
create table public.enrollments (
  course_id    integer not null references public.courses(id) on delete cascade,
  student_id   integer not null references public.users(id) on delete cascade,
  enrolled_at  timestamptz not null default now(),
  primary key (course_id, student_id)
);

-- a quiz; similarity_threshold is the teacher's cut-off for flagging (0..1)
create table public.quizzes (
  id                    integer generated always as identity primary key,
  course_id             integer not null references public.courses(id) on delete cascade,
  title                 text not null,
  description           text not null default '',
  similarity_threshold  numeric(3,2) not null default 0.60,
  time_limit_minutes    integer,
  is_open               boolean not null default true,
  created_by            integer not null references public.users(id) on delete restrict,
  created_at            timestamptz not null default now()
);

-- questions: 'mcq' is marked automatically, 'text' is a written answer
create table public.questions (
  id        integer generated always as identity primary key,
  quiz_id   integer not null references public.quizzes(id) on delete cascade,
  position  integer not null,
  kind      public.question_kind not null,
  prompt    text not null,
  marks     integer not null default 1
);

-- the choices of an MCQ
create table public.options (
  id           integer generated always as identity primary key,
  question_id  integer not null references public.questions(id) on delete cascade,
  position     integer not null,
  body         text not null,
  is_correct   boolean not null default false
);

-- one attempt per student per quiz
create table public.attempts (
  id            integer generated always as identity primary key,
  quiz_id       integer not null references public.quizzes(id) on delete cascade,
  student_id    integer not null references public.users(id) on delete cascade,
  status        public.attempt_status not null default 'in_progress',
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  score         numeric(6,2),
  tab_switches  integer not null default 0
);

-- one answer per question per attempt; normalized_text is filled by the
-- trigger in 05_logic.sql
create table public.answers (
  id                  integer generated always as identity primary key,
  attempt_id          integer not null references public.attempts(id) on delete cascade,
  question_id         integer not null references public.questions(id) on delete cascade,
  option_id           integer,
  answer_text         text,
  normalized_text     text,
  time_spent_seconds  integer not null default 0,
  is_correct          boolean,
  answered_at         timestamptz not null default now()
);

-- one row per compared pair of attempts
create table public.similarity_results (
  id                    integer generated always as identity primary key,
  quiz_id               integer not null references public.quizzes(id) on delete cascade,
  attempt_a_id          integer not null references public.attempts(id) on delete cascade,
  attempt_b_id          integer not null references public.attempts(id) on delete cascade,
  same_wrong_mcq        integer not null default 0,
  text_similarity       numeric(5,4) not null default 0,
  levenshtein_distance  integer,
  overall_score         numeric(5,4) not null default 0,
  computed_at           timestamptz not null default now()
);

-- pairs at or above the threshold, waiting for the teacher's decision
create table public.flags (
  id             integer generated always as identity primary key,
  similarity_id  integer not null references public.similarity_results(id) on delete cascade,
  quiz_id        integer not null references public.quizzes(id) on delete cascade,
  status         public.flag_status not null default 'pending',
  note           text,
  reviewed_by    integer references public.users(id) on delete set null,
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now()
);

-- a student challenges a confirmed copying decision
create table public.appeals (
  id          integer generated always as identity primary key,
  flag_id     integer not null references public.flags(id) on delete cascade,
  student_id  integer not null references public.users(id) on delete cascade,
  reason      text not null,
  status      public.appeal_status not null default 'open',
  response    text,
  decided_by  integer references public.users(id) on delete set null,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);

-- internal log of every important action (custom schema)
create table audit.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    integer references public.users(id) on delete set null,
  action      text not null,
  entity      text,
  entity_id   integer,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- Indexes for foreign keys and searches (PK / UNIQUE columns are indexed already)
create index answers_normalized_trgm_idx on public.answers using gin (normalized_text gin_trgm_ops);
create index answers_question_idx        on public.answers (question_id);
create index attempts_student_idx        on public.attempts (student_id);
create index enrollments_student_idx     on public.enrollments (student_id);
create index similarity_quiz_idx         on public.similarity_results (quiz_id);
create index flags_quiz_status_idx       on public.flags (quiz_id, status);
create index appeals_student_idx         on public.appeals (student_id);
create index audit_created_idx           on audit.audit_log (created_at desc);
