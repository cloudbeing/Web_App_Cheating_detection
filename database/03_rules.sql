-- =====================================================================
-- 03_rules.sql  ·  Named CHECK and UNIQUE constraints
-- Every rule has a name, so an error message says which rule was broken.
-- =====================================================================

-- users
alter table public.users
  add constraint users_email_unique  unique (email),
  add constraint users_email_format  check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add constraint users_name_not_blank check (btrim(name) <> '');

-- courses: a teacher cannot have two courses with the same code
alter table public.courses
  add constraint courses_teacher_code_unique unique (teacher_id, code);

-- quizzes
alter table public.quizzes
  add constraint quizzes_threshold_range  check (similarity_threshold between 0 and 1),
  add constraint quizzes_time_limit_positive check (time_limit_minutes is null or time_limit_minutes > 0),
  add constraint quizzes_title_not_blank  check (btrim(title) <> '');

-- questions
alter table public.questions
  add constraint questions_quiz_position_unique unique (quiz_id, position),
  add constraint questions_position_positive    check (position > 0),
  add constraint questions_marks_not_negative   check (marks >= 0);

-- options; (id, question_id) is unique so an answer can prove its option
-- belongs to its question
alter table public.options
  add constraint options_question_position_unique unique (question_id, position),
  add constraint options_id_question_unique       unique (id, question_id);

-- attempts
alter table public.attempts
  add constraint attempts_one_per_student      unique (quiz_id, student_id),
  add constraint attempts_tab_switches_positive check (tab_switches >= 0),
  add constraint attempts_score_not_negative   check (score is null or score >= 0),
  add constraint attempts_submitted_has_time   check ((status = 'submitted') = (submitted_at is not null));

-- answers
alter table public.answers
  add constraint answers_one_per_question     unique (attempt_id, question_id),
  add constraint answers_time_not_negative    check (time_spent_seconds >= 0),
  add constraint answers_option_matches_question
    foreign key (option_id, question_id) references public.options(id, question_id) on delete cascade;

-- similarity_results: each pair is stored once (smaller attempt id first)
alter table public.similarity_results
  add constraint similarity_pair_unique   unique (attempt_a_id, attempt_b_id),
  add constraint similarity_pair_ordered  check (attempt_a_id < attempt_b_id),
  add constraint similarity_scores_range  check (text_similarity between 0 and 1 and overall_score between 0 and 1),
  add constraint similarity_same_wrong_positive check (same_wrong_mcq >= 0);

-- flags: one flag per compared pair; a decided flag has a reviewer
alter table public.flags
  add constraint flags_one_per_pair      unique (similarity_id),
  add constraint flags_decided_reviewed  check (status = 'pending' or reviewed_at is not null);

-- appeals: one challenge per student per flag, with a real reason
alter table public.appeals
  add constraint appeals_one_per_student  unique (flag_id, student_id),
  add constraint appeals_reason_length    check (char_length(btrim(reason)) between 20 and 2000),
  add constraint appeals_decided_has_time check ((status = 'open') = (decided_at is null));

-- ---------------------------------------------------------------------
-- Row Level Security: access rule for Supabase's public API.
-- RLS is on with no policies, so the anon and authenticated keys cannot
-- read or change any row (users.password_hash stays private). The app
-- connects as the database owner / service_role, which bypass RLS, and
-- does its own role checks in code and inside run_detection().
-- ---------------------------------------------------------------------
alter table public.users              enable row level security;
alter table public.courses            enable row level security;
alter table public.enrollments        enable row level security;
alter table public.quizzes            enable row level security;
alter table public.questions          enable row level security;
alter table public.options            enable row level security;
alter table public.attempts           enable row level security;
alter table public.answers            enable row level security;
alter table public.similarity_results enable row level security;
alter table public.flags              enable row level security;
alter table public.appeals            enable row level security;
alter table audit.audit_log           enable row level security;
