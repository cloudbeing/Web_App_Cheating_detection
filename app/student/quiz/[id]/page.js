import { notFound } from 'next/navigation';
import Link from 'next/link';
import Sheet from '@/components/Sheet';
import AttemptForm from '@/components/AttemptForm';
import { STUDENT_LINKS } from '@/lib/nav';
import { requireRole, toId } from '@/lib/auth';
import { getQuizForStudent, startAttempt } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quiz' };

export default async function StudentQuizPage({ params }) {
  const session = requireRole('student');
  const quizId = toId(params.id);
  const quiz = quizId && (await getQuizForStudent(quizId, session.uid));
  if (!quiz) notFound();
  const links = STUDENT_LINKS;
  const mcqMarks = quiz.questions.filter((q) => q.kind === 'mcq').reduce((s, q) => s + q.marks, 0);
  const totalMarks = quiz.questions.reduce((s, q) => s + q.marks, 0);

  if (!quiz.is_open) {
    return (
      <Sheet session={session} links={links}>
        <h1>{quiz.title}</h1>
        <p>This quiz is closed. Ask your teacher if you think that is a mistake.</p>
        <p><Link href="/student">Back to your quizzes</Link></p>
      </Sheet>
    );
  }

  const attempt = await startAttempt(quiz.id, session.uid);

  if (attempt.status === 'submitted') {
    return (
      <Sheet session={session} links={links}>
        <div className="pair-head">
          <span className="mark mark-big">{attempt.score}/{mcqMarks}</span>
          <h1>{quiz.title}</h1>
          <p className="lead">{quiz.course_code} {quiz.course_title} · handed in</p>
        </div>
        <p>
          Your multiple choice score is shown above. Written answers are marked by your teacher, and every pair of students
          is compared for copying.
        </p>
        <p><Link href="/student">Back to your quizzes</Link></p>
      </Sheet>
    );
  }

  return (
    <Sheet session={session} links={links}>
      <h1>{quiz.title}</h1>
      <p className="lead">
        {quiz.course_code} {quiz.course_title} · {quiz.questions.length} questions · {totalMarks} marks
        {quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} minutes` : ''}
      </p>
      {quiz.description && <p>{quiz.description}</p>}
      <p className="hint">
        Name: {session.name}. Marks for each question show beside it. Time on each question and leaving this page
        are recorded.
      </p>
      <AttemptForm
        attemptId={attempt.id}
        questions={quiz.questions}
        timeLimitMinutes={quiz.time_limit_minutes}
        startedAt={attempt.started_at}
      />
    </Sheet>
  );
}
