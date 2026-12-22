-- =====================================================================
-- 05_logic.sql  ·  PL/pgSQL functions, trigger and RPC actions
--   normalize_answer()          trigger: cleans written answers
--   pair_score(...)             scalar function: one pair's overall score
--   quiz_pair_report(quiz_id)   table function: every compared pair of a quiz
--   run_detection(quiz_id, ...) multi-step action, called with supabase.rpc()
-- =====================================================================

-- ---------------------------------------------------------------------
-- Trigger: store a cleaned copy of every written answer
-- lowercase -> remove punctuation -> collapse spaces -> trim
-- '  ACID means   Atomicity, Consistency!! '  ->  'acid means atomicity consistency'
-- ---------------------------------------------------------------------
create function public.normalize_answer()
returns trigger
language plpgsql
as $$
begin
  if new.answer_text is null then
    new.normalized_text := null;
  else
    new.normalized_text := btrim(regexp_replace(regexp_replace(lower(new.answer_text),
                                 '[[:punct:]]', '', 'g'), '\s+', ' ', 'g'));
    if new.normalized_text = '' then
      new.normalized_text := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger answers_normalize
  before insert or update of answer_text on public.answers
  for each row execute function public.normalize_answer();

-- ---------------------------------------------------------------------
-- Scalar function: overall copying score of one pair (0..1)
--   text part = best pg_trgm similarity of their written answers
--   mcq part  = same wrong options / number of MCQs
--   overall   = 0.7 * text + 0.3 * mcq  (only one part if the quiz has
--               only one kind of question)
-- ---------------------------------------------------------------------
create function public.pair_score(p_text_sim numeric, p_same_wrong integer,
                                  p_n_mcq integer, p_n_text integer)
returns numeric
language plpgsql
immutable
as $$
declare
  v_mcq numeric := 0;
begin
  if p_n_mcq > 0 then
    v_mcq := coalesce(p_same_wrong, 0)::numeric / p_n_mcq;
  end if;

  if p_n_mcq = 0 and p_n_text = 0 then
    return 0;
  elsif p_n_text = 0 then
    return round(v_mcq, 4);
  elsif p_n_mcq = 0 then
    return round(coalesce(p_text_sim, 0), 4);
  end if;
  return round(0.7 * coalesce(p_text_sim, 0) + 0.3 * v_mcq, 4);
end;
$$;

-- ---------------------------------------------------------------------
-- Table function: every compared pair of a quiz, highest score first.
-- Used by the Reports page:  select * from quiz_pair_report(1);
-- ---------------------------------------------------------------------
create function public.quiz_pair_report(p_quiz_id integer)
returns table (
  student_a        text,
  student_b        text,
  overall_score    numeric,
  text_similarity  numeric,
  same_wrong_mcq   integer,
  flag_status      text,
  above_threshold  boolean
)
language plpgsql
stable
as $$
begin
  return query
  select ua.name, ub.name, s.overall_score, s.text_similarity, s.same_wrong_mcq,
         coalesce(f.status::text, 'not flagged'),
         s.overall_score >= z.similarity_threshold
    from public.similarity_results s
    join public.quizzes z  on z.id = s.quiz_id
    join public.attempts a on a.id = s.attempt_a_id
    join public.attempts b on b.id = s.attempt_b_id
    join public.users ua   on ua.id = a.student_id
    join public.users ub   on ub.id = b.student_id
    left join public.flags f on f.similarity_id = s.id
   where s.quiz_id = p_quiz_id
   order by s.overall_score desc, ua.name;
end;
$$;

-- ---------------------------------------------------------------------
-- Multi-step action (RPC): run the copying check for one quiz.
-- Called from the app with  supabase.rpc('run_detection', {...})
--   1. check the person may run it (the quiz's teacher, or an admin)
--   2. lock the quiz row so two checks cannot run at the same time
--   3. score every pair of submitted attempts and upsert similarity_results
--   4. flag every pair at or above the threshold (once)
--   5. write an audit row
-- All steps are one transaction: if any step fails, nothing is saved.
-- Returns {"pairsChecked": n, "pairsFlagged": n}.
-- ---------------------------------------------------------------------
-- SECURITY DEFINER: runs with the owner's rights, so the API role that
-- calls it (service_role) needs only EXECUTE, not rights on every table.
-- The function does its own permission check (step 1), and search_path
-- is fixed so nobody can swap in a fake table or function.
create function public.run_detection(p_quiz_id integer, p_actor_id integer)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_role     public.user_role;
  v_teacher  integer;
  v_n_mcq    integer;
  v_n_text   integer;
  v_checked  integer;
  v_flagged  integer;
begin
  -- 1. permission
  select role into v_role from public.users where id = p_actor_id;
  select c.teacher_id into v_teacher
    from public.quizzes z join public.courses c on c.id = z.course_id
   where z.id = p_quiz_id;
  if v_teacher is null then
    raise exception 'Quiz % not found', p_quiz_id using errcode = 'P0002';
  end if;
  if v_role is distinct from 'admin' and v_teacher is distinct from p_actor_id then
    raise exception 'Only the quiz teacher or an admin can run the check' using errcode = '42501';
  end if;

  -- 2. lock
  perform 1 from public.quizzes where id = p_quiz_id for update;

  select count(*) filter (where kind = 'mcq'), count(*) filter (where kind = 'text')
    into v_n_mcq, v_n_text
    from public.questions where quiz_id = p_quiz_id;

  -- 3. score every pair (a.id < b.id keeps each pair once)
  with subs as (
    select id from public.attempts where quiz_id = p_quiz_id and status = 'submitted'
  ),
  pairs as (
    select a.id as a_id, b.id as b_id from subs a join subs b on a.id < b.id
  ),
  mcq as (
    select p.a_id, p.b_id, count(*)::int as same_wrong
      from pairs p
      join public.answers x   on x.attempt_id = p.a_id
      join public.answers y   on y.attempt_id = p.b_id and y.question_id = x.question_id
      join public.questions q on q.id = x.question_id and q.kind = 'mcq'
     where x.option_id = y.option_id and x.is_correct = false
     group by p.a_id, p.b_id
  ),
  txt as (
    select p.a_id, p.b_id,
           max(similarity(x.normalized_text, y.normalized_text))::numeric as sim,
           min(levenshtein(left(x.normalized_text, 255), left(y.normalized_text, 255))) as lev
      from pairs p
      join public.answers x   on x.attempt_id = p.a_id
      join public.answers y   on y.attempt_id = p.b_id and y.question_id = x.question_id
      join public.questions q on q.id = x.question_id and q.kind = 'text'
     where x.normalized_text is not null and y.normalized_text is not null
     group by p.a_id, p.b_id
  )
  insert into public.similarity_results
         (quiz_id, attempt_a_id, attempt_b_id, same_wrong_mcq, text_similarity,
          levenshtein_distance, overall_score, computed_at)
  select p_quiz_id, p.a_id, p.b_id, coalesce(m.same_wrong, 0),
         round(coalesce(t.sim, 0), 4), t.lev,
         public.pair_score(t.sim, m.same_wrong, v_n_mcq, v_n_text), now()
    from pairs p
    left join mcq m on m.a_id = p.a_id and m.b_id = p.b_id
    left join txt t on t.a_id = p.a_id and t.b_id = p.b_id
  on conflict (attempt_a_id, attempt_b_id) do update
     set same_wrong_mcq       = excluded.same_wrong_mcq,
         text_similarity      = excluded.text_similarity,
         levenshtein_distance = excluded.levenshtein_distance,
         overall_score        = excluded.overall_score,
         computed_at          = now();
  get diagnostics v_checked = row_count;

  -- 4. flag pairs at or above the threshold that are not flagged yet
  insert into public.flags (similarity_id, quiz_id)
  select s.id, s.quiz_id
    from public.similarity_results s
    join public.quizzes z on z.id = s.quiz_id
   where s.quiz_id = p_quiz_id and s.overall_score >= z.similarity_threshold
  on conflict (similarity_id) do nothing;
  get diagnostics v_flagged = row_count;

  -- 5. audit
  insert into audit.audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'run_detection', 'quiz', p_quiz_id,
          jsonb_build_object('pairsChecked', v_checked, 'pairsFlagged', v_flagged));

  return jsonb_build_object('pairsChecked', v_checked, 'pairsFlagged', v_flagged);
end;
$$;

-- The app calls run_detection from its server with the Supabase secret key.
-- Browsers (anon / logged-in Supabase roles) may not call it directly.
revoke execute on function public.run_detection(integer, integer) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function public.run_detection(integer, integer) from anon, authenticated';
    execute 'grant execute on function public.run_detection(integer, integer) to service_role';
  end if;
end;
$$;
