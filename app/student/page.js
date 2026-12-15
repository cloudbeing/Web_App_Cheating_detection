import Link from 'next/link';
import Sheet from '@/components/Sheet';
import { requireRole } from '@/lib/auth';
import { listStudentQuizzes } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function StudentHome() {
  const session = requireRole('student');
  const quizzes = await listStudentQuizzes(session.uid);
  return (
    <Sheet session={session}>
      <h1>Your quizzes</h1>
      <p className="lead">Your marks for multiple choice questions appear in the margin after you hand in.</p>
      {quizzes.length === 0 ? (
        <p className="hint">You are not enrolled in any course with a quiz.</p>
      ) : (
        <ul className="ruled">
          {quizzes.map((q) => (
            <li key={q.id} className="row">
              {q.attempt_status === 'submitted' && <span className="mark">{q.score}/{q.mcq_marks}</span>}
              {q.attempt_status === 'submitted' ? (
                <span className="row-title">{q.title}</span>
              ) : q.is_open ? (
                <Link href={`/student/quiz/${q.id}`} className="row-title">{q.title}</Link>
              ) : (
                <span className="row-title">{q.title}</span>
              )}
              <span className="meta">
                {q.course_code} ·{' '}
                {q.attempt_status === 'submitted'
                  ? 'handed in'
                  : !q.is_open
                    ? 'closed'
                    : q.attempt_status === 'in_progress'
                      ? 'started, not handed in'
                      : q.time_limit_minutes
                        ? `${q.time_limit_minutes} minutes`
                        : 'not started'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
