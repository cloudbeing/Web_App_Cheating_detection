import Sheet from '@/components/Sheet';
import QuizPicker from '@/components/QuizPicker';
import SqlNote from '@/components/SqlNote';
import { requireRole, toId } from '@/lib/auth';
import { TEACHER_LINKS, ADMIN_LINKS } from '@/lib/nav';
import { quizOverview, studentsPending, questionDifficulty, copyGroups } from '@/lib/reports';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Analytics' };

export default async function AnalyticsPage({ searchParams }) {
  const session = requireRole('teacher', 'admin');
  const links = session.role === 'admin' ? ADMIN_LINKS : TEACHER_LINKS;
  const [quizzes, pending, groups] = await Promise.all([quizOverview(session), studentsPending(session), copyGroups(session)]);
  const quizId = quizzes.some((q) => q.quiz_id === toId(searchParams?.quiz)) ? toId(searchParams.quiz) : quizzes[0]?.quiz_id;
  const quiz = quizzes.find((q) => q.quiz_id === quizId);
  const difficulty = quizId ? await questionDifficulty(session, quizId) : [];

  const submitted = quizzes.reduce((s, q) => s + q.submitted, 0);
  const flags = quizzes.reduce((s, q) => s + q.flags_total, 0);

  return (
    <Sheet session={session} links={links} wide>
      <h1>Analytics</h1>
      <p className="lead">Live numbers from the database views. Nothing here is counted in the browser.</p>

      <dl className="stats">
        <div><dt>Quizzes</dt><dd>{quizzes.length}</dd></div>
        <div><dt>Answers handed in</dt><dd>{submitted}</dd></div>
        <div><dt>Flagged pairs</dt><dd>{flags}</dd></div>
        <div><dt>Still to hand in</dt><dd>{pending.length}</dd></div>
      </dl>

      <section className="block" aria-labelledby="cg-h">
        <h2 id="cg-h">Copying groups</h2>
        <SqlNote object="analytics.v_copy_groups" technique="WITH RECURSIVE: if A was flagged with B and B with C, all three form one group" />
        {groups.length === 0 ? (
          <p className="hint">No flagged pairs yet, so there are no groups.</p>
        ) : (
          <ul className="groups">
            {groups.map((g) => (
              <li key={`${g.quiz_id}-${g.group_id}`} className="group">
                <span className="group-size">{g.group_size}</span>
                <span>
                  <strong>{g.students}</strong>
                  <span className="meta"> · {g.quiz_title}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {quiz && (
        <section className="block" aria-labelledby="qd-h">
          <div className="report-head">
            <h2 id="qd-h">Question difficulty · {quiz.quiz_title}</h2>
            <QuizPicker quizzes={quizzes} current={quizId} path="/analytics" />
          </div>
          <SqlNote object="analytics.v_question_difficulty" technique="regular CTE (WITH stats AS ...) per question" />
          <ol className="bars">
            {difficulty.map((d) => (
              <li key={d.position} className="bar-row">
                <span className="qnum">{d.position}</span>
                <span className="bar-label">{d.prompt}</span>
                {d.kind === 'mcq' ? (
                  <span className="bar" aria-label={`${d.percent_correct ?? 0}% correct`}>
                    <span className="bar-fill" style={{ width: `${d.percent_correct ?? 0}%` }} />
                    <span className="bar-num">{d.percent_correct === null ? 'no answers' : `${d.percent_correct}% correct`}</span>
                  </span>
                ) : (
                  <span className="meta bar-text">written · {d.answered} answers</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="block" aria-labelledby="sp-h">
        <h2 id="sp-h">Students still to hand in</h2>
        <SqlNote object="analytics.v_students_pending" technique="correlated subquery with NOT EXISTS" />
        {pending.length === 0 ? (
          <p className="hint">Everyone has handed in every open quiz.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Student</th><th>Email</th><th>Quiz</th></tr></thead>
              <tbody>
                {pending.map((p) => (
                  <tr key={`${p.quiz_id}-${p.email}`}><td>{p.student_name}</td><td>{p.email}</td><td>{p.quiz_title}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Sheet>
  );
}
