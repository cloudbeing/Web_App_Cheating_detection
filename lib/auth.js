import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { getSession } from './session';

export function homeFor(role) {
  if (role === 'teacher') return '/teacher';
  if (role === 'admin') return '/admin';
  return '/student';
}

// Pages: send people to login, or to their own home if the role is wrong.
export function requireRole(...roles) {
  const session = getSession();
  if (!session) redirect('/login');
  if (!roles.includes(session.role)) redirect(homeFor(session.role));
  return session;
}

// API routes: returns { session } or { error: NextResponse }
export function apiRole(...roles) {
  const session = getSession();
  if (!session) return { error: NextResponse.json({ error: 'Please log in.' }, { status: 401 }) };
  if (!roles.includes(session.role)) {
    return { error: NextResponse.json({ error: 'You do not have access to this.' }, { status: 403 }) };
  }
  return { session };
}

export function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}
