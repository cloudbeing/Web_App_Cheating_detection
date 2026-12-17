import Link from 'next/link';
import Sheet from '@/components/Sheet';
import Circled from '@/components/Circled';
import { FlagStatus, AppealStatus } from '@/components/StatusWord';
import { STUDENT_LINKS } from '@/lib/nav';
import { requireRole } from '@/lib/auth';
import { listStudentQuizzes } from '@/lib/data';
import { listStudentFlags } from '@/lib/appeals';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your quizzes' };

function quizState(q) {
  if (q.attempt_status === 'submitted') return 'handed in';
  if (!q.is_open) return 'closed';
  if (q.attempt_status === 'in_progress') return 'started, not handed in';
  return q.time_limit_minutes ? `${q.time_limit_minutes} minutes` : 'no time limit';
}

export default async function StudentHome() {
  const session = requireRole('student');
  const [quizzes, flags] = await Promise.all([listStudentQuizzes(session.uid), listStudentFlags(session.uid)]);
  const toDo = quizzes.filter((q) => q.attempt_status !== 'submitted' && q.is_open);

  return (
    <Sheet session={session} links={STUDENT_LINKS}>
      <h1>Your quizzes</h1>
      <p className="lead">
        {toDo.length === 0
          ? 'Nothing waiting for you right now.'
          : `${toDo.length} ${toDo.length === 1 ? 'quiz is' : 'quizzes are'} waiting for you.`}{' '}
        Multiple choice marks appear in the margin once you hand in.
      </p>

      {quizzes.length === 0 ? (
        <p className="hint">You are not enrolled in a course with a quiz yet. Ask your teacher to add your email.</p>
      ) : (
        <ul className="ruled">
          {quizzes.map((q) => {
            const canOpen = q.attempt_status !== 'submitted' && q.is_open;
            return (
              <li key={q.id} className="row">
                {q.attempt_status === 'submitted' && <span className="mark">{q.score}/{q.mcq_marks}</span>}
                {canOpen ? (
                  <Link href={`/student/quiz/${q.id}`} className="row-title">{q.title}</Link>
                ) : (
                  <span className="row-title">{q.title}</span>
                )}
                <span className="meta">{q.course_code} · {quizState(q)}</span>
              </li>
            );
          })}
        </ul>
      )}

      {flags.length > 0 && (
        <section className="block" aria-labelledby="flags-h">
          <h2 id="flags-h">Copying decisions about your work</h2>
          <p className="hint">
            Your teacher decided that your answers and another student&apos;s are too alike. If you did not copy, you
            can challenge the decision.
          </p>
          <ul className="ruled">
            {flags.map((f) => (
              <li key={f.flag_id} className="row">
                <span className="mark"><Circled value={f.overall_score} /></span>
                <Link href={`/student/flag/${f.flag_id}`} className="row-title">{f.quiz_title}</Link>
                <span className="meta">
                  <FlagStatus status={f.status} />
                  {f.appeal_status ? <> · <AppealStatus status={f.appeal_status} /></> : f.status === 'confirmed' ? ' · you can challenge this' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Sheet>
  );
}
