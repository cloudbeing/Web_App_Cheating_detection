import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { getQuizForStaff, logAudit } from '@/lib/data';
import { runSimilarity } from '@/lib/queries';
import { errorResponse, badRequest } from '@/lib/http';

// "Check for copying" button.
export async function POST(req, { params }) {
  const { session, error } = apiRole('teacher', 'admin');
  if (error) return error;
  try {
    const quizId = toId(params.id);
    if (!quizId) return badRequest('Bad quiz id.');
    const quiz = await getQuizForStaff(quizId, session);
    if (!quiz) return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });

    const result = await runSimilarity(quizId);
    await logAudit({
      actorId: session.uid,
      action: 'run_detection',
      entity: 'quiz',
      entityId: quizId,
      details: { ...result, threshold: quiz.similarity_threshold },
    });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
