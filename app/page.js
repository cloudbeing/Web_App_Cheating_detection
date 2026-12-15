import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { homeFor } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default function Home() {
  const session = getSession();
  redirect(session ? homeFor(session.role) : '/login');
}
