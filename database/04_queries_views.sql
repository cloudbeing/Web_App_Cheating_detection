-- =====================================================================
-- 04_queries_views.sql  ·  Joins, subqueries, CTEs and views
-- Every report in the app reads one of these views, so the filtering and
-- counting happen in SQL, not in the browser.
--   Reports page   (/reports)   : sections 1 to 4
--   Analytics page (/analytics) : sections 5 to 8
-- =====================================================================

-- 1. Quiz overview  ·  INNER JOIN + LEFT JOIN + GROUP BY + COALESCE
--    INNER JOIN: every quiz has a course and a teacher.
--    LEFT JOIN : a quiz with no attempts or flags still shows, with 0.
create view analytics.v_quiz_overview as
select z.id                                                   as quiz_id,
       z.title                                                as quiz_title,
       c.code                                                 as course_code,
       c.teacher_id,
       t.name                                                 as teacher_name,
       z.is_open,
       count(distinct a.id) filter (where a.status = 'submitted') as submitted,
       coalesce(round(avg(a.score) filter (where a.status = 'submitted'), 2), 0) as avg_score,
       count(distinct f.id)                                   as flags_total,
       count(distinct f.id) filter (where f.status = 'confirmed') as flags_confirmed
  from public.quizzes z
  join public.courses c       on c.id = z.course_id
  join public.users t         on t.id = c.teacher_id
  left join public.attempts a on a.quiz_id = z.id
  left join public.flags f    on f.quiz_id = z.id
 group by z.id, z.title, c.code, c.teacher_id, t.name, z.is_open;

-- 2. Student results  ·  LEFT JOIN + COALESCE for students who did not hand in
create view analytics.v_student_results as
select c.teacher_id,
       z.id                                  as quiz_id,
       z.title                               as quiz_title,
       s.id                                  as student_id,
       s.name                                as student_name,
       coalesce(a.status::text, 'not started') as attempt_status,
       coalesce(a.score, 0)                  as score,
       coalesce(a.tab_switches, 0)           as tab_switches
  from public.enrollments e
  join public.courses c       on c.id = e.course_id
  join public.users s         on s.id = e.student_id
  join public.quizzes z       on z.course_id = c.id
  left join public.attempts a on a.quiz_id = z.id and a.student_id = s.id;

-- 3. Same wrong answers  ·  SELF JOIN of answers + GROUP BY ... HAVING
--    answers x and y are the same table: two different attempts that picked
--    the same WRONG option. HAVING keeps pairs with 2 or more such answers.
create view analytics.v_shared_wrong_answers as
select c.teacher_id,
       q.quiz_id,
       ua.name            as student_a,
       ub.name            as student_b,
       count(*)           as same_wrong_answers
  from public.answers x
  join public.answers y     on y.question_id = x.question_id
                           and y.option_id   = x.option_id
                           and x.attempt_id  < y.attempt_id
  join public.questions q   on q.id = x.question_id
  join public.quizzes z     on z.id = q.quiz_id
  join public.courses c     on c.id = z.course_id
  join public.attempts aa   on aa.id = x.attempt_id
  join public.attempts ab   on ab.id = y.attempt_id
  join public.users ua      on ua.id = aa.student_id
  join public.users ub      on ub.id = ab.student_id
 where x.is_correct = false
 group by c.teacher_id, q.quiz_id, ua.name, ub.name
having count(*) >= 2;

-- 4. Enrolment vs attempts  ·  FULL OUTER JOIN
--    Left side : every (quiz, student) that SHOULD have an attempt.
--    Right side: every attempt that exists.
--    Rows with no attempt = students who never opened the quiz;
--    rows with no enrolment = attempts by students no longer enrolled.
create view analytics.v_enrolment_vs_attempts as
with expected as (
  select z.id as quiz_id, e.student_id, c.teacher_id
    from public.quizzes z
    join public.courses c     on c.id = z.course_id
    join public.enrollments e on e.course_id = c.id
)
select coalesce(ex.teacher_id, c2.teacher_id)  as teacher_id,
       coalesce(ex.quiz_id, a.quiz_id)         as quiz_id,
       z.title                                 as quiz_title,
       u.name                                  as student_name,
       case
         when a.id is null           then 'enrolled, no attempt'
         when ex.student_id is null  then 'attempt, not enrolled'
         else a.status::text
       end                                     as situation
  from expected ex
  full outer join public.attempts a on a.quiz_id = ex.quiz_id and a.student_id = ex.student_id
  join public.quizzes z  on z.id = coalesce(ex.quiz_id, a.quiz_id)
  join public.courses c2 on c2.id = z.course_id
  join public.users u    on u.id = coalesce(ex.student_id, a.student_id);

-- 5. Students still to hand in  ·  correlated subquery with NOT EXISTS
--    For each enrolled student and open quiz, the inner query looks for a
--    submitted attempt by THAT student for THAT quiz.
create view analytics.v_students_pending as
select c.teacher_id, z.id as quiz_id, z.title as quiz_title, u.name as student_name, u.email
  from public.quizzes z
  join public.courses c     on c.id = z.course_id
  join public.enrollments e on e.course_id = c.id
  join public.users u       on u.id = e.student_id
 where z.is_open
   and not exists (
         select 1
           from public.attempts a
          where a.quiz_id    = z.id
            and a.student_id = e.student_id
            and a.status     = 'submitted');

-- 6. Question difficulty  ·  regular CTE (WITH)
create view analytics.v_question_difficulty as
with stats as (
  select a.question_id,
         count(*)                                as answered,
         count(*) filter (where a.is_correct)    as correct
    from public.answers a
    join public.attempts t on t.id = a.attempt_id and t.status = 'submitted'
   group by a.question_id
)
select c.teacher_id, q.quiz_id, q.position, q.kind, q.prompt,
       coalesce(s.answered, 0)                                         as answered,
       coalesce(s.correct, 0)                                          as correct,
       case when q.kind = 'mcq' and s.answered > 0
            then round(100.0 * s.correct / s.answered) end             as percent_correct
  from public.questions q
  join public.quizzes z on z.id = q.quiz_id
  join public.courses c on c.id = z.course_id
  left join stats s     on s.question_id = q.id;

-- 7. Copying groups  ·  recursive CTE (WITH RECURSIVE)
--    If A was flagged with B, and B with C, then A, B and C form one group.
--    The recursion walks the flagged pairs (both directions) from every
--    student until no new student is reached; the smallest student id in
--    the group names the group.
create view analytics.v_copy_groups as
with recursive edges as (
  select s.quiz_id, aa.student_id as s1, ab.student_id as s2
    from public.flags f
    join public.similarity_results s on s.id = f.similarity_id
    join public.attempts aa on aa.id = s.attempt_a_id
    join public.attempts ab on ab.id = s.attempt_b_id
   where f.status <> 'dismissed'
  union
  select s.quiz_id, ab.student_id, aa.student_id
    from public.flags f
    join public.similarity_results s on s.id = f.similarity_id
    join public.attempts aa on aa.id = s.attempt_a_id
    join public.attempts ab on ab.id = s.attempt_b_id
   where f.status <> 'dismissed'
),
reach (quiz_id, start_id, student_id) as (
  select quiz_id, s1, s1 from edges
  union
  select r.quiz_id, r.start_id, e.s2
    from reach r
    join edges e on e.quiz_id = r.quiz_id and e.s1 = r.student_id
),
groups as (
  select quiz_id, student_id, min(start_id) as group_id
    from reach
   group by quiz_id, student_id
)
select c.teacher_id, g.quiz_id, z.title as quiz_title, g.group_id,
       count(*)                               as group_size,
       string_agg(u.name, ', ' order by u.name) as students
  from groups g
  join public.users u   on u.id = g.student_id
  join public.quizzes z on z.id = g.quiz_id
  join public.courses c on c.id = z.course_id
 group by c.teacher_id, g.quiz_id, z.title, g.group_id;
