import Link from 'next/link';
import { notFound } from 'next/navigation';
import Sheet from '@/components/Sheet';
import Circled from '@/components/Circled';
import TodoNote from '@/components/TodoNote';
import DetectButton from '@/components/DetectButton';
import ThresholdForm from '@/components/ThresholdForm';
import { requireRole, toId } from '@/lib/auth';
import { getQuizForStaff, listAttemptsForQuiz, listAuditForQuiz } from '@/lib/data';
import { getFlaggedPairs, TodoError } from '@/lib/queries';
import { formatDuration, formatWhen, describeAudit } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function TeacherQuizPage({ params }) {
  const session = requireRole('teacher', 'admin');
  const quizId = toId(params.id);
  const quiz = quizId && (await getQuizForStaff(quizId, session));
  if (!quiz) notFound();

  const [attempts, audit] = await Promise.all([listAttemptsForQuiz(quizId), listAuditForQuiz(quizId)]);
  let pairs = [];
  let todo = null;
  try {
    pairs = await getFlaggedPairs(quizId);
  } catch (err) {
    if (err instanceof TodoError) todo = err.fn;
    else throw err;
  }
  const submitted = attempts.filter((a) => a.status === 'submitted');
  const home = session.role === 'admin' ? '/admin' : '/teacher';

  return (
    <Sheet session={session} links={[{ href: home, label: 'All quizzes' }]}>
      <p className="eyebrow">{quiz.course_code} {quiz.course_title}</p>
      <h1>{quiz.title}</h1>
      <p className="lead">
        {quiz.question_count} questions · {quiz.time_limit_minutes ? `${quiz.time_limit_minutes} minutes` : 'no time limit'} ·{' '}
        {quiz.is_open ? 'open to students' : 'closed'}
      </p>
      <ThresholdForm quizId={quiz.id} threshold={quiz.similarity_threshold} isOpen={quiz.is_open} />

      <section className="block">
        <h2>Flagged pairs</h2>
        <DetectButton quizId={quiz.id} />
        {todo ? (
          <TodoNote fn={todo} />
        ) : pairs.length === 0 ? (
          <p className="hint">No pairs flagged. Press the button after students have handed in.</p>
        ) : (
          <ul className="ruled">
            {pairs.map((p) => (
              <li key={p.flag_id} className="row">
                <span className="mark"><Circled value={p.overall_score} /></span>
                <Link href={`/teacher/flag/${p.flag_id}`} className="row-title">
                  {p.student_a} and {p.student_b}
                </Link>
                <span className="meta">
                  text {Number(p.text_similarity).toFixed(2)} · same wrong choices {p.same_wrong_mcq} ·{' '}
                  <span className={`status status-${p.status}`}>{p.status}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="block">
        <h2>Handed in <span className="meta">{submitted.length} of {attempts.length} started</span></h2>
        {attempts.length === 0 ? (
          <p className="hint">Nobody has opened this quiz yet.</p>
        ) : (
          <ul className="ruled">
            {attempts.map((a) => (
              <li key={a.id} className="row">
                {a.score !== null && <span className="mark">{a.score}/{quiz.mcq_marks}</span>}
                <span className="row-title">{a.student_name}</span>
                <span className="meta">
                  {a.status === 'submitted'
                    ? `${formatDuration(a.total_seconds)} on answers · left page ${a.tab_switches}x · ${formatWhen(a.submitted_at)}`
                    : 'still writing'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="block">
        <h2>Audit log</h2>
        {audit.length === 0 ? (
          <p className="hint">Nothing recorded yet.</p>
        ) : (
          <ul className="ruled small">
            {audit.map((e) => (
              <li key={e.id} className="row">
                <span className="row-title">{describeAudit(e)}</span>
                <span className="meta">{e.actor_name || 'system'} · {formatWhen(e.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Sheet>
  );
}
