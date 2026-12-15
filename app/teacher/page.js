import Link from 'next/link';
import Sheet from '@/components/Sheet';
import { requireRole } from '@/lib/auth';
import { listTeacherQuizzes, listTeacherCourses } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function TeacherHome() {
  const session = requireRole('teacher');
  const [quizzes, courses] = await Promise.all([listTeacherQuizzes(session.uid), listTeacherCourses(session.uid)]);

  return (
    <Sheet session={session} links={[{ href: '/teacher/new', label: 'New quiz' }]}>
      <h1>Your quizzes</h1>
      <p className="lead">Pairs waiting for your review are counted in the margin.</p>

      {courses.length === 0 && <p>No courses yet. <Link href="/teacher/new">Create one</Link>.</p>}

      {courses.map((c) => {
        const list = quizzes.filter((q) => q.course_id === c.id);
        return (
          <section key={c.id} className="block">
            <h2>{c.code} {c.title} <span className="meta">{c.students} students</span></h2>
            {list.length === 0 ? (
              <p className="hint">No quizzes in this course yet.</p>
            ) : (
              <ul className="ruled">
                {list.map((q) => (
                  <li key={q.id} className="row">
                    {q.pending_flags > 0 && <span className="mark">{q.pending_flags}</span>}
                    <Link href={`/teacher/quiz/${q.id}`} className="row-title">{q.title}</Link>
                    <span className="meta">
                      {q.submitted} handed in · flag at {q.similarity_threshold.toFixed(2)}
                      {!q.is_open && ' · closed'}
                    </span>
                  </li>
                ))}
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
