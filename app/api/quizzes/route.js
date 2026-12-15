import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { createQuiz } from '@/lib/data';
import { errorResponse, readJson, badRequest } from '@/lib/http';

export async function POST(req) {
  const { session, error } = apiRole('teacher');
  if (error) return error;
  try {
    const body = await readJson(req);
    const courseId = toId(body?.courseId);
    const title = String(body?.title || '').trim();
    const description = String(body?.description || '').trim();
    const threshold = Number(body?.threshold ?? 0.6);
    const timeLimit = body?.timeLimit ? Number(body.timeLimit) : null;
    if (!courseId) return badRequest('Choose a course.');
    if (!title) return badRequest('Give the quiz a title.');
    if (!(threshold > 0 && threshold <= 1)) return badRequest('Threshold must be between 0.01 and 1.');
    if (timeLimit !== null && !(Number.isInteger(timeLimit) && timeLimit > 0)) {
      return badRequest('Time limit must be a whole number of minutes.');
    }

    const raw = Array.isArray(body?.questions) ? body.questions : [];
    if (!raw.length) return badRequest('Add at least one question.');
    const questions = [];
    for (const [i, q] of raw.entries()) {
      const prompt = String(q?.prompt || '').trim();
      const kind = q?.kind === 'mcq' ? 'mcq' : 'text';
      const marks = Number.isInteger(Number(q?.marks)) && Number(q.marks) >= 0 ? Number(q.marks) : 1;
      if (!prompt) return badRequest(`Question ${i + 1} has no text.`);
      if (kind === 'mcq') {
        const options = (Array.isArray(q.options) ? q.options : [])
          .map((o) => ({ body: String(o?.body || '').trim() }))
          .filter((o) => o.body);
        const correct = Number(q.correct);
        if (options.length < 2) return badRequest(`Question ${i + 1} needs at least two options.`);
        if (!(Number.isInteger(correct) && correct >= 0 && correct < options.length)) {
          return badRequest(`Mark the correct option for question ${i + 1}.`);
        }
        questions.push({ kind, prompt, marks, options, correct });
      } else {
        questions.push({ kind, prompt, marks });
      }
    }

    const id = await createQuiz({ teacherId: session.uid, courseId, title, description, threshold, timeLimit, questions });
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
