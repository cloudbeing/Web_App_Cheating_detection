import { NextResponse } from 'next/server';
import { TodoError } from './queries';

// Turns thrown errors into JSON responses the components can show.
export function errorResponse(err) {
  if (err instanceof TodoError) {
    return NextResponse.json({ error: 'Query not written yet', todo: err.fn }, { status: 501 });
  }
  if (err?.status) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err?.code === '23505') {
    return NextResponse.json({ error: 'That already exists.' }, { status: 409 });
  }
  console.error(err);
  const dev = process.env.NODE_ENV !== 'production';
  return NextResponse.json(
    { error: dev ? `Server error: ${err?.message}` : 'Something went wrong on the server.' },
    { status: 500 }
  );
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export function badRequest(message) {
  return NextResponse.json({ error: message }, { status: 400 });
}
