import { NextResponse } from 'next/server';
import { findUserByEmail, logAudit } from '@/lib/data';
import { setSessionCookie, verifyPassword } from '@/lib/session';
import { homeFor } from '@/lib/auth';
import { errorResponse, readJson, badRequest } from '@/lib/http';

export async function POST(req) {
  try {
    const body = await readJson(req);
    const email = String(body?.email || '').trim();
    const password = String(body?.password || '');
    if (!email || !password) return badRequest('Enter your email and password.');

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: 'Wrong email or password.' }, { status: 401 });
    }
    await logAudit({ actorId: user.id, action: 'login', entity: 'user', entityId: user.id });
    const res = NextResponse.json({ ok: true, home: homeFor(user.role) });
    setSessionCookie(res, user);
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
