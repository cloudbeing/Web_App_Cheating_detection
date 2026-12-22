import { NextResponse } from 'next/server';
import { apiRole, toId } from '@/lib/auth';
import { getQuizForStaff } from '@/lib/data';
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

    // supabase.rpc('run_detection') : see lib/queries.js and database/05_logic.sql
    const result = await runSimilarity(quizId, session.uid);
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
