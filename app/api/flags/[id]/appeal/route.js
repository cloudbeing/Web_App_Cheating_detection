import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { createAppeal } from '@/lib/appeals';
import { errorResponse, readJson, badRequest } from '@/lib/http';

// Student challenges a confirmed copying decision.
export async function POST(req, { params }) {
  const { session, error } = apiRole('student');
  if (error) return error;
  try {
    const flagId = toId(params.id);
    if (!flagId) return badRequest('Bad flag id.');
    const body = await readJson(req);
    const appeal = await createAppeal({ flagId, studentId: session.uid, reason: body?.reason });
    return NextResponse.json(appeal, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
