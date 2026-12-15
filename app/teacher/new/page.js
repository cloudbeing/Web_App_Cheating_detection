import Sheet from '@/components/Sheet';
import QuizForm from '@/components/QuizForm';
import CourseForm from '@/components/CourseForm';
import { requireRole } from '@/lib/auth';
import { listTeacherCourses } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function NewQuizPage() {
  const session = requireRole('teacher');
  const courses = await listTeacherCourses(session.uid);
  return (
    <Sheet session={session} links={[{ href: '/teacher', label: 'Your quizzes' }]}>
      <h1>New quiz</h1>
      <QuizForm courses={courses} />
      <section className="block">
        <h2>New course</h2>
        <CourseForm />
      </section>
    </Sheet>
  );
}
