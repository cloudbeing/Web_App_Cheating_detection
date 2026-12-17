import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { decideAppeal } from '@/lib/appeals';
import { errorResponse, readJson, badRequest } from '@/lib/http';

// Teacher (or admin) accepts or rejects a student's challenge.
export async function POST(req, { params }) {
  const { session, error } = apiRole('teacher', 'admin');
  if (error) return error;
  try {
    const appealId = toId(params.id);
    if (!appealId) return badRequest('Bad challenge id.');
    const body = await readJson(req);
    const result = await decideAppeal({ appealId, session, decision: body?.decision, response: body?.response });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
