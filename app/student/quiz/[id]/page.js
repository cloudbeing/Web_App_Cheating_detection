import { notFound } from 'next/navigation';
import Link from 'next/link';
import Sheet from '@/components/Sheet';
import AttemptForm from '@/components/AttemptForm';
import { requireRole, toId } from '@/lib/auth';
import { getQuizForStudent, startAttempt } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function StudentQuizPage({ params }) {
  const session = requireRole('student');
  const quizId = toId(params.id);
  const quiz = quizId && (await getQuizForStudent(quizId, session.uid));
  if (!quiz) notFound();
  const links = [{ href: '/student', label: 'Your quizzes' }];
  const mcqMarks = quiz.questions.filter((q) => q.kind === 'mcq').reduce((s, q) => s + q.marks, 0);

  if (!quiz.is_open) {
    return (
      <Sheet session={session} links={links}>
        <h1>{quiz.title}</h1>
        <p>This quiz is closed.</p>
      </Sheet>
    );
  }

  const attempt = await startAttempt(quiz.id, session.uid);

  if (attempt.status === 'submitted') {
    return (
      <Sheet session={session} links={links}>
        <p className="eyebrow">{quiz.course_code} {quiz.course_title}</p>
        <div className="row result">
          <span className="mark mark-big">{attempt.score}/{mcqMarks}</span>
          <h1>{quiz.title}</h1>
        </div>
        <p>Handed in. Your multiple choice score is in the margin. Written answers are marked by your teacher.</p>
        <p><Link href="/student">Back to your quizzes</Link></p>
      </Sheet>
    );
  }

  return (
    <Sheet session={session} links={links}>
      <p className="eyebrow">{quiz.course_code} {quiz.course_title}</p>
      <h1>{quiz.title}</h1>
      {quiz.description && <p className="lead">{quiz.description}</p>}
      <p className="hint">
        Name: {session.name}
        {quiz.time_limit_minutes ? ` · time allowed ${quiz.time_limit_minutes} minutes` : ''} · marks for each
        question are in the margin
      </p>
      <AttemptForm attemptId={attempt.id} questions={quiz.questions} />
    </Sheet>
  );
}
