import Link from 'next/link';
import { notFound } from 'next/navigation';
import Sheet from '@/components/Sheet';
import Circled from '@/components/Circled';
import TodoNote from '@/components/TodoNote';
import DetectButton from '@/components/DetectButton';
import ThresholdForm from '@/components/ThresholdForm';
import { FlagStatus } from '@/components/StatusWord';
import { requireRole, toId } from '@/lib/auth';
import { TEACHER_LINKS, ADMIN_LINKS } from '@/lib/nav';
import { getQuizForStaff, listAttemptsForQuiz, listAuditForQuiz } from '@/lib/data';
import { getFlaggedPairs, TodoError } from '@/lib/queries';
import { openAppealCounts } from '@/lib/appeals';
import { formatDuration, formatWhen, describeAudit } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quiz' };

export default async function TeacherQuizPage({ params }) {
  const session = requireRole('teacher', 'admin');
  const quizId = toId(params.id);
  const quiz = quizId && (await getQuizForStaff(quizId, session));
  if (!quiz) notFound();

  const [attempts, audit, appeals] = await Promise.all([
    listAttemptsForQuiz(quizId),
    listAuditForQuiz(quizId),
    openAppealCounts(quizId),
  ]);
  let pairs = [];
  let todo = null;
  try {
    pairs = await getFlaggedPairs(quizId);
  } catch (err) {
    if (err instanceof TodoError) todo = err.fn;
    else throw err;
  }
  const submitted = attempts.filter((a) => a.status === 'submitted');
  const pendingCount = pairs.filter((p) => p.status === 'pending').length;

  return (
    <Sheet session={session} links={session.role === 'admin' ? ADMIN_LINKS : TEACHER_LINKS}>
      <h1>{quiz.title}</h1>
      <p className="lead">
        {quiz.course_code} {quiz.course_title} · {quiz.question_count} questions ·{' '}
        {quiz.time_limit_minutes ? `${quiz.time_limit_minutes} minutes` : 'no time limit'} ·{' '}
        {quiz.is_open ? 'open to students' : 'closed'}
      </p>
      <ThresholdForm quizId={quiz.id} threshold={quiz.similarity_threshold} isOpen={quiz.is_open} />

      <section className="block" aria-labelledby="pairs-h">
        <h2 id="pairs-h">
          Flagged pairs{' '}
          <span className="meta">
            {pairs.length ? `${pendingCount} waiting of ${pairs.length}` : `${submitted.length} sheets to compare`}
          </span>
        </h2>
        <DetectButton quizId={quiz.id} disabled={submitted.length < 2} />
        {todo ? (
          <TodoNote fn={todo} />
        ) : pairs.length === 0 ? (
          <p className="hint">
            {submitted.length < 2
              ? 'At least two students must hand in before sheets can be compared.'
              : 'No pair is above the threshold yet. Run the check after more students hand in.'}
          </p>
        ) : (
          <ul className="ruled">
            {pairs.map((p) => (
              <li key={p.flag_id} className="row">
                <span className="mark"><Circled value={p.overall_score} /></span>
                <Link href={`/teacher/flag/${p.flag_id}`} className="row-title">
                  {p.student_a} and {p.student_b}
                </Link>
                <span className="meta">
                  text {Math.round(p.text_similarity * 100)} · same wrong {p.same_wrong_mcq} ·{' '}
                  <FlagStatus status={p.status} />
                  {appeals[p.flag_id] > 0 && <span className="pen"> · student challenged</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="block" aria-labelledby="sheets-h">
        <h2 id="sheets-h">Handed in <span className="meta">{submitted.length} of {attempts.length} started</span></h2>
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
                    ? `${formatDuration(a.total_seconds)} on answers · left page ${a.tab_switches}× · ${formatWhen(a.submitted_at)}`
                    : 'still writing'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="block" aria-labelledby="audit-h">
        <h2 id="audit-h">Audit log</h2>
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
