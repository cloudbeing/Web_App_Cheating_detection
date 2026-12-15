import { redirect } from 'next/navigation';
import Sheet from '@/components/Sheet';
import LoginForm from '@/components/LoginForm';
import { getSession } from '@/lib/session';
import { homeFor } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const session = getSession();
  if (session) redirect(homeFor(session.role));
  return (
    <Sheet>
      <h1>Log in</h1>
      <p className="lead">Quizzes for Advance Database Systems. Answers are compared for copying after you hand in.</p>
      <LoginForm />
      <p className="hint demo">
        Demo accounts: teacher@verbatim.test, student1@verbatim.test to student6@verbatim.test,
        admin@verbatim.test. Password: password123
      </p>
    </Sheet>
  );
}
