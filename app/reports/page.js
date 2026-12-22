import Link from 'next/link';
import Sheet from '@/components/Sheet';
import QuizPicker from '@/components/QuizPicker';
import SqlNote from '@/components/SqlNote';
import { requireRole, toId } from '@/lib/auth';
import { TEACHER_LINKS, ADMIN_LINKS } from '@/lib/nav';
import { quizOverview, studentResults, sharedWrongAnswers, enrolmentVsAttempts, pairReport } from '@/lib/reports';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reports' };

const pct = (v) => (v === null || v === undefined ? '-' : Math.round(v * 100));

export default async function ReportsPage({ searchParams }) {
  const session = requireRole('teacher', 'admin');
  const links = session.role === 'admin' ? ADMIN_LINKS : TEACHER_LINKS;
  const quizzes = await quizOverview(session);
  const quizId = quizzes.some((q) => q.quiz_id === toId(searchParams?.quiz)) ? toId(searchParams.quiz) : quizzes[0]?.quiz_id;
  const quiz = quizzes.find((q) => q.quiz_id === quizId);

  const [results, shared, enrol, pairs] = quizId
    ? await Promise.all([
        studentResults(session, quizId),
        sharedWrongAnswers(session, quizId),
        enrolmentVsAttempts(session, quizId),
        pairReport(quizId),
      ])
    : [[], [], [], []];

  return (
    <Sheet session={session} links={links} wide>
      <h1>Reports</h1>
      <p className="lead">Every table on this page comes straight from a SQL view or function in the database.</p>

      <section className="block" aria-labelledby="ov-h">
        <h2 id="ov-h">Quiz overview</h2>
        <SqlNote object="analytics.v_quiz_overview" technique="INNER JOIN + LEFT JOIN, GROUP BY, COALESCE" />
        {quizzes.length === 0 ? (
          <p className="hint">No quizzes yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Quiz</th><th>Course</th><th>Teacher</th><th className="num">Handed in</th><th className="num">Average MCQ score</th><th className="num">Flags</th><th className="num">Confirmed</th></tr></thead>
              <tbody>
                {quizzes.map((q) => (
                  <tr key={q.quiz_id}>
                    <td><Link href={`/teacher/quiz/${q.quiz_id}`}>{q.quiz_title}</Link></td>
                    <td>{q.course_code}</td>
                    <td>{q.teacher_name}</td>
                    <td className="num">{q.submitted}</td>
                    <td className="num">{q.avg_score.toFixed(2)}</td>
                    <td className="num">{q.flags_total}</td>
                    <td className="num">{q.flags_confirmed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {quiz && (
        <>
          <div className="report-head">
            <h2>Details for {quiz.quiz_title}</h2>
            <QuizPicker quizzes={quizzes} current={quizId} path="/reports" />
          </div>

          <div className="report-grid">
            <section className="block" aria-labelledby="sr-h">
              <h2 id="sr-h">Student results</h2>
              <SqlNote object="analytics.v_student_results" technique="LEFT JOIN, COALESCE for students with no attempt" />
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Student</th><th>Status</th><th className="num">MCQ score</th><th className="num">Left page</th></tr></thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.student_name}>
                        <td>{r.student_name}</td>
                        <td><span className={`status status-${r.attempt_status.replace(' ', '-')}`}>{r.attempt_status.replace('_', ' ')}</span></td>
                        <td className="num">{r.score}</td>
                        <td className="num">{r.tab_switches}×</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="block" aria-labelledby="ev-h">
              <h2 id="ev-h">Enrolment and attempts</h2>
              <SqlNote object="analytics.v_enrolment_vs_attempts" technique="FULL OUTER JOIN of enrolled students and attempts" />
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Student</th><th>Situation</th></tr></thead>
                  <tbody>
                    {enrol.map((r) => (
                      <tr key={r.student_name}>
                        <td>{r.student_name}</td>
                        <td>{r.situation.replace('_', ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="block" aria-labelledby="sw-h">
            <h2 id="sw-h">Same wrong answers</h2>
            <SqlNote object="analytics.v_shared_wrong_answers" technique="SELF JOIN of answers, GROUP BY ... HAVING count(*) >= 2" />
            {shared.length === 0 ? (
              <p className="hint">No two students share two or more wrong options.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Student</th><th>Student</th><th className="num">Same wrong options</th></tr></thead>
                  <tbody>
                    {shared.map((r) => (
                      <tr key={r.student_a + r.student_b}>
                        <td>{r.student_a}</td><td>{r.student_b}</td><td className="num">{r.same_wrong_answers}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="block" aria-labelledby="pr-h">
            <h2 id="pr-h">Every compared pair</h2>
            <SqlNote object="quiz_pair_report(quiz_id)" technique="table-valued PL/pgSQL function; scores come from the scalar function pair_score()" />
            {pairs.length === 0 ? (
              <p className="hint">The copy check has not run yet. Press Check for copying on the quiz page.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Student</th><th>Student</th><th className="num">Overall</th><th className="num">Text match</th><th className="num">Same wrong</th><th>Flag</th></tr></thead>
                  <tbody>
                    {pairs.map((p) => (
                      <tr key={p.student_a + p.student_b} className={p.above_threshold ? 'row-hot' : undefined}>
                        <td>{p.student_a}</td>
                        <td>{p.student_b}</td>
                        <td className="num"><strong>{pct(p.overall_score)}</strong></td>
                        <td className="num">{pct(p.text_similarity)}</td>
                        <td className="num">{p.same_wrong_mcq}</td>
                        <td><span className={`status status-${p.flag_status.replace(' ', '-')}`}>{p.flag_status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </Sheet>
  );
}
