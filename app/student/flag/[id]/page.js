import Link from 'next/link';
import { notFound } from 'next/navigation';
import Sheet from '@/components/Sheet';
import Circled from '@/components/Circled';
import AppealForm from '@/components/AppealForm';
import { FlagStatus, AppealStatus } from '@/components/StatusWord';
import { STUDENT_LINKS } from '@/lib/nav';
import { requireRole, toId } from '@/lib/auth';
import { getStudentFlag } from '@/lib/appeals';
import { formatWhen } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Copying decision' };

export default async function StudentFlagPage({ params }) {
  const session = requireRole('student');
  const flagId = toId(params.id);
  const flag = flagId && (await getStudentFlag(flagId, session.uid));
  if (!flag) notFound();

  return (
    <Sheet session={session} links={STUDENT_LINKS}>
      <div className="pair-head">
        <span className="mark mark-big"><Circled value={flag.overall_score} big /></span>
        <h1>{flag.quiz_title}</h1>
        <p className="lead">
          {flag.course_code} · <FlagStatus status={flag.status} />
          {flag.reviewed_at && ` on ${formatWhen(flag.reviewed_at)}`}
        </p>
      </div>

      <p>
        Your answers and another student&apos;s scored {Math.round(flag.overall_score * 100)} out of 100 for
        similarity. Written answers matched {Math.round(flag.text_similarity * 100)}%
        {flag.same_wrong_mcq > 0 &&
          `, and you picked the same wrong option in ${flag.same_wrong_mcq} multiple choice ${flag.same_wrong_mcq === 1 ? 'question' : 'questions'}`}
        . The other student&apos;s name and answers stay private.
      </p>
      {flag.note && <blockquote className="teacher-note">Teacher&apos;s note: {flag.note}</blockquote>}

      <section className="block" aria-labelledby="mine-h">
        <h2 id="mine-h">Your answers</h2>
        <ol className="compare">
          {flag.questions.map((q) => (
            <li key={q.question_id} className="compare-row">
              {q.similarity !== null && <span className="mark"><Circled value={q.similarity} /></span>}
              <p className="prompt"><span className="qnum">{q.position}</span> {q.prompt}</p>
              <p className={q.kind === 'text' ? 'answer answer-text' : 'answer'}>
                {q.same_wrong ? <mark className="hl">{q.my_answer}</mark> : q.my_answer || <span className="blank">No answer</span>}
              </p>
              {q.same_wrong && <p className="meta">Same wrong option as the other student.</p>}
            </li>
          ))}
        </ol>
      </section>

      <section className="block" aria-labelledby="ch-h">
        <h2 id="ch-h">Challenge this decision</h2>
        {flag.appeal_id ? (
          <>
            <p>
              <AppealStatus status={flag.appeal_status} /> · sent {formatWhen(flag.appeal_created_at)}
              {flag.appeal_decided_at && `, decided ${formatWhen(flag.appeal_decided_at)}`}
            </p>
            <blockquote className="student-note">{flag.appeal_reason}</blockquote>
            {flag.appeal_response && <blockquote className="teacher-note">Teacher&apos;s reply: {flag.appeal_response}</blockquote>}
            {flag.appeal_status === 'open' && <p className="hint">Your teacher will read it next to both sets of answers.</p>}
          </>
        ) : flag.status === 'confirmed' ? (
          <AppealForm flagId={flag.flag_id} />
        ) : (
          <p className="hint">This decision is no longer active, so there is nothing to challenge.</p>
        )}
      </section>

      <p className="hint"><Link href="/student">Back to your quizzes</Link></p>
    </Sheet>
  );
}
