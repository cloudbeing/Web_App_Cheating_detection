import Link from 'next/link';
import Sheet from '@/components/Sheet';
import { requireRole } from '@/lib/auth';
import { listTeacherQuizzes, listTeacherCourses } from '@/lib/data';
import { TEACHER_LINKS } from '@/lib/nav';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your quizzes' };


export default async function TeacherHome() {
  const session = requireRole('teacher');
  const [quizzes, courses] = await Promise.all([listTeacherQuizzes(session.uid), listTeacherCourses(session.uid)]);
  const pending = quizzes.reduce((s, q) => s + q.pending_flags, 0);
  const appeals = quizzes.reduce((s, q) => s + q.open_appeals, 0);

  const todo = [];
  if (pending) todo.push(`${pending} flagged ${pending === 1 ? 'pair' : 'pairs'} to review`);
  if (appeals) todo.push(`${appeals} student ${appeals === 1 ? 'challenge' : 'challenges'} to answer`);

  return (
    <Sheet session={session} links={TEACHER_LINKS}>
      <h1>Your quizzes</h1>
      <p className="lead">
        {todo.length ? `You have ${todo.join(' and ')}.` : 'Nothing is waiting for your review.'} The number beside a quiz counts
        what is waiting on it.
      </p>

      {courses.length === 0 && (
        <p>
          No courses yet. <Link href="/teacher/new">Create a course and your first quiz</Link>.
        </p>
      )}

      {courses.map((c) => {
        const list = quizzes.filter((q) => q.course_id === c.id);
        return (
          <section key={c.id} className="block">
            <h2>{c.code} {c.title} <span className="meta">{c.students} students</span></h2>
            {list.length === 0 ? (
              <p className="hint">No quizzes in this course yet. <Link href="/teacher/new">Add one</Link>.</p>
            ) : (
              <ul className="ruled">
                {list.map((q) => {
                  const waiting = q.pending_flags + q.open_appeals;
                  return (
                    <li key={q.id} className="row">
                      {waiting > 0 && <span className="mark mark-alert">{waiting}</span>}
                      <Link href={`/teacher/quiz/${q.id}`} className="row-title">{q.title}</Link>
                      <span className="meta">
                        {q.submitted} handed in · flags at {Math.round(q.similarity_threshold * 100)}
                        {q.open_appeals > 0 && <span className="pen"> · {q.open_appeals} challenged</span>}
                        {!q.is_open && ' · closed'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      <div className="actions">
        <Link href="/teacher/new" className="btn">New quiz</Link>
      </div>
    </Sheet>
  );
}
