import Link from 'next/link';
import { notFound } from 'next/navigation';
import Sheet from '@/components/Sheet';
import Circled from '@/components/Circled';
import TodoNote from '@/components/TodoNote';
import Highlighted from '@/components/Highlighted';
import ReviewButtons from '@/components/ReviewButtons';
import AppealDecision from '@/components/AppealDecision';
import { FlagStatus, AppealStatus } from '@/components/StatusWord';
import { listAppealsForFlag } from '@/lib/appeals';
import { requireRole, toId } from '@/lib/auth';
import { getFlagQuizId, getQuizForStaff } from '@/lib/data';
import { getPairComparison, TodoError } from '@/lib/queries';
import { sharedWords } from '@/lib/highlight';
import { formatDuration, formatWhen } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Compare answers' };

function Mark({ correct }) {
  if (correct === true) return <span className="tick">right</span>;
  if (correct === false) return <span className="cross">wrong</span>;
  return null;
}

export default async function FlagPage({ params }) {
  const session = requireRole('teacher', 'admin');
  const flagId = toId(params.id);
  const quizId = flagId && (await getFlagQuizId(flagId));
  const quiz = quizId && (await getQuizForStaff(quizId, session));
  if (!quiz) notFound();

  const appeals = await listAppealsForFlag(flagId);
  let data = null;
  let todo = null;
  try {
    data = await getPairComparison(flagId);
  } catch (err) {
    if (err instanceof TodoError) todo = err.fn;
    else throw err;
  }
  const back = { href: `/teacher/quiz/${quiz.id}`, label: quiz.title };

  if (todo) {
    return (
      <Sheet session={session} links={[back]}>
        <h1>Compare answers</h1>
        <TodoNote fn={todo} />
      </Sheet>
    );
  }
  if (!data) notFound();
  const { flag, a, b, questions } = data;

  return (
    <Sheet session={session} links={[back]} wide>
      <div className="pair-head">
        <span className="mark mark-big"><Circled value={flag.overall_score} big /></span>
        <h1>{a.student_name} and {b.student_name}</h1>
        <p className="lead">
          {flag.quiz_title} · text similarity {Number(flag.text_similarity).toFixed(2)}
          {flag.levenshtein_distance !== null && flag.levenshtein_distance !== undefined && ` · edit distance ${flag.levenshtein_distance}`}
          {' '}· same wrong choices {flag.same_wrong_mcq} ·{' '}
          <FlagStatus status={flag.status} />
          {flag.reviewed_by_name && ` by ${flag.reviewed_by_name}, ${formatWhen(flag.reviewed_at)}`}
        </p>
      </div>

      <div className="columns columns-head">
        {[a, b].map((s) => (
          <div key={s.attempt_id} className="col">
            <p className="student">
              <strong>{s.student_name}</strong>
              <span className="hand">{s.score ?? '-'}/{quiz.mcq_marks}</span>
            </p>
            <p className="meta">
              {formatDuration(s.total_seconds)} on answers · left page {s.tab_switches}x · handed in {formatWhen(s.submitted_at)}
            </p>
          </div>
        ))}
      </div>

      <ol className="compare">
        {questions.map((q) => {
          const shared = q.kind === 'text' ? sharedWords(q.answer_a, q.answer_b) : new Set();
          const sameMcq = q.kind === 'mcq' && q.answer_a && q.answer_a === q.answer_b;
          return (
            <li key={q.question_id} className="compare-row">
              {q.similarity !== null && q.similarity !== undefined && (
                <span className="mark"><Circled value={q.similarity} /></span>
              )}
              <p className="prompt"><span className="qnum">{q.position}.</span> {q.prompt}</p>
              <div className="columns">
                {[
                  [q.answer_a, q.seconds_a, q.correct_a],
                  [q.answer_b, q.seconds_b, q.correct_b],
                ].map(([text, secs, correct], i) => (
                  <div key={i} className="col">
                    <p className={q.kind === 'text' ? 'answer answer-text' : 'answer'}>
                      {q.kind === 'text' ? (
                        <Highlighted text={text} shared={shared} />
                      ) : sameMcq && correct === false ? (
                        <mark className="hl">{text}</mark>
                      ) : (
                        text || <span className="blank">No answer</span>
                      )}
                    </p>
                    <p className="meta">
                      {secs !== null && secs !== undefined ? `${formatDuration(secs)}` : ''} <Mark correct={correct} />
                    </p>
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      {appeals.length > 0 && (
        <section className="block" aria-labelledby="appeals-h">
          <h2 id="appeals-h">Student challenges</h2>
          {appeals.map((ap) => (
            <div key={ap.id} className="appeal">
              <p>
                <strong>{ap.student_name}</strong> · <AppealStatus status={ap.status} /> · sent {formatWhen(ap.created_at)}
                {ap.decided_by_name && `, decided by ${ap.decided_by_name} ${formatWhen(ap.decided_at)}`}
              </p>
              <blockquote className="student-note">{ap.reason}</blockquote>
              {ap.response && <blockquote className="teacher-note">Your reply: {ap.response}</blockquote>}
              {ap.status === 'open' && <AppealDecision appealId={ap.id} />}
            </div>
          ))}
        </section>
      )}

      <section className="block">
        <h2>Your decision</h2>
        {flag.status === 'pending' && (
          <p className="hint">If you confirm, both students see the decision and can challenge it.</p>
        )}
        <ReviewButtons flagId={flag.id} status={flag.status} note={flag.note} />
        <p className="hint"><Link href={`/teacher/quiz/${quiz.id}`}>Back to the quiz</Link></p>
      </section>
    </Sheet>
  );
}
