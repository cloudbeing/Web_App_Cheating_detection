import Link from 'next/link';

// Quiz chooser for report pages: a link per quiz, ?quiz=<id>.
export default function QuizPicker({ quizzes, current, path }) {
  if (quizzes.length < 2) return null;
  return (
    <nav className="picker" aria-label="Choose a quiz">
      {quizzes.map((q) => (
        <Link key={q.quiz_id} href={`${path}?quiz=${q.quiz_id}`} aria-current={q.quiz_id === current ? 'page' : undefined}>
          {q.quiz_title}
        </Link>
      ))}
    </nav>
  );
}
