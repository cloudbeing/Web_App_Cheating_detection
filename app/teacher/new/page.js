import Sheet from '@/components/Sheet';
import QuizForm from '@/components/QuizForm';
import CourseForm from '@/components/CourseForm';
import { requireRole } from '@/lib/auth';
import { listTeacherCourses } from '@/lib/data';
import { TEACHER_LINKS } from '@/lib/nav';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New quiz' };

export default async function NewQuizPage() {
  const session = requireRole('teacher');
  const courses = await listTeacherCourses(session.uid);
  return (
    <Sheet session={session} links={TEACHER_LINKS}>
      <h1>New quiz</h1>
      <p className="lead">Write the questions, tick the right option for each multiple choice, and set how alike two students' answers must be before the pair is flagged.</p>
      <QuizForm courses={courses} />
      <section className="block">
        <h2>New course</h2>
        <CourseForm />
      </section>
    </Sheet>
  );
}
