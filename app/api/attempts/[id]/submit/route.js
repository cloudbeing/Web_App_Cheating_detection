import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { logAudit } from '@/lib/data';
import { submitAttempt, AlreadySubmittedError, AttemptNotFoundError } from '@/lib/queries';
import { errorResponse, readJson, badRequest } from '@/lib/http';

export async function POST(req, { params }) {
  const { session, error } = apiRole('student');
  if (error) return error;
  try {
    const attemptId = toId(params.id);
    if (!attemptId) return badRequest('Bad attempt id.');
    const body = await readJson(req);
    if (!Array.isArray(body?.answers)) return badRequest('No answers sent.');

    const answers = body.answers
      .map((a) => ({
        questionId: toId(a?.questionId),
        optionId: toId(a?.optionId),
        text: typeof a?.text === 'string' && a.text.trim() ? a.text.slice(0, 5000) : null,
        seconds: Math.max(0, Math.min(86400, Math.round(Number(a?.seconds) || 0))),
      }))
      .filter((a) => a.questionId);
    const tabSwitches = Math.max(0, Math.round(Number(body?.tabSwitches) || 0));

    const result = await submitAttempt({ attemptId, studentId: session.uid, answers, tabSwitches });
    await logAudit({
      actorId: session.uid,
      action: 'submit_attempt',
      entity: 'attempt',
      entityId: attemptId,
      details: { score: result?.score, tab_switches: tabSwitches },
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AlreadySubmittedError) {
      return NextResponse.json({ error: 'Already submitted.' }, { status: 409 });
    }
    if (err instanceof AttemptNotFoundError) {
      return NextResponse.json({ error: 'Attempt not found.' }, { status: 404 });
    }
    return errorResponse(err);
  }
}
