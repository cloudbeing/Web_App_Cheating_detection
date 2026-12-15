import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { updateQuizSettings } from '@/lib/data';
import { errorResponse, readJson, badRequest } from '@/lib/http';

// Teacher changes the similarity threshold or opens / closes the quiz.
export async function PATCH(req, { params }) {
  const { session, error } = apiRole('teacher', 'admin');
  if (error) return error;
  try {
    const quizId = toId(params.id);
    if (!quizId) return badRequest('Bad quiz id.');
    const body = await readJson(req);
    let threshold = null;
    if (body?.threshold !== undefined) {
      threshold = Number(body.threshold);
      if (!(threshold > 0 && threshold <= 1)) return badRequest('Threshold must be between 0.01 and 1.');
    }
    const isOpen = typeof body?.isOpen === 'boolean' ? body.isOpen : null;
    const ok = await updateQuizSettings({ quizId, session, threshold, isOpen });
    if (!ok) return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
