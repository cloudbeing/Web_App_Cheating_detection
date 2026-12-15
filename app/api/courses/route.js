import { NextResponse } from 'next/server';
import { apiRole } from '@/lib/auth';
import { createCourse } from '@/lib/data';
import { errorResponse, readJson, badRequest } from '@/lib/http';

export async function POST(req) {
  const { session, error } = apiRole('teacher');
  if (error) return error;
  try {
    const body = await readJson(req);
    const code = String(body?.code || '').trim();
    const title = String(body?.title || '').trim();
    if (!code || !title) return badRequest('Course code and title are required.');
    const studentEmails = String(body?.students || '')
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const result = await createCourse({ teacherId: session.uid, code, title, studentEmails });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
