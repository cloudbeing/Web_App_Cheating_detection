import { redirect } from 'next/navigation';
import Sheet from '@/components/Sheet';
import LoginForm from '@/components/LoginForm';
import { getSession } from '@/lib/session';
import { homeFor } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Log in' };

export default function LoginPage() {
  const session = getSession();
  if (session) redirect(homeFor(session.role));
  return (
    <Sheet>
      <h1>Log in</h1>
      <p className="lead">
        Quizzes for Advance Database Systems. After everyone hands in, the database compares every pair of
        answer sheets and points the teacher to the ones that look copied.
      </p>
      <LoginForm />
    </Sheet>
  );
}
