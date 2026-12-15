import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { reviewFlag } from '@/lib/data';
import { errorResponse, readJson, badRequest } from '@/lib/http';

// Teacher confirms or dismisses a flagged pair.
export async function POST(req, { params }) {
  const { session, error } = apiRole('teacher', 'admin');
  if (error) return error;
  try {
    const flagId = toId(params.id);
    if (!flagId) return badRequest('Bad flag id.');
    const body = await readJson(req);
    const decision = body?.decision;
    if (!['confirmed', 'dismissed', 'pending'].includes(decision)) {
      return badRequest('Decision must be confirmed, dismissed or pending.');
    }
    const note = String(body?.note || '').slice(0, 2000);
    const row = await reviewFlag({ flagId, session, decision, note });
    if (!row) return NextResponse.json({ error: 'Flag not found.' }, { status: 404 });
    return NextResponse.json(row);
  } catch (err) {
    return errorResponse(err);
  }
}
