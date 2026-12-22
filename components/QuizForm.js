'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const blankMcq = () => ({ kind: 'mcq', prompt: '', marks: 1, options: ['', '', '', ''], correct: null });
const blankText = () => ({ kind: 'text', prompt: '', marks: 3 });

export default function QuizForm({ courses }) {
  const router = useRouter();
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [threshold, setThreshold] = useState('0.60');
  const [timeLimit, setTimeLimit] = useState('20');
  const [questions, setQuestions] = useState([blankMcq()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setQ = (i, patch) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const removeQ = (i) => setQuestions((qs) => qs.filter((_, j) => j !== i));
  const setOpt = (i, k, val) =>
    setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, options: q.options.map((o, m) => (m === k ? val : o)) } : q)));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: Number(courseId),
          title,
          description,
          threshold: Number(threshold),
          timeLimit: timeLimit ? Number(timeLimit) : null,
          questions: questions.map((q) =>
            q.kind === 'mcq'
              ? { ...q, options: q.options.map((body) => ({ body })), correct: q.correct }
              : q
          ),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the quiz.');
      router.push(`/teacher/quiz/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!courses.length) return <p>Create a course first, then add a quiz to it.</p>;

  return (
    <form onSubmit={onSubmit} className="form">
      <label className="field">
        <span>Course</span>
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.code} {c.title}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <label className="field">
        <span>Instructions for students</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Flag pairs at similarity of</span>
          <input type="number" min="0.01" max="1" step="0.01" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
        </label>
        <label className="field">
          <span>Time limit (minutes)</span>
          <input type="number" min="1" step="1" value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} />
        </label>
      </div>

      <h2>Questions</h2>
      <ol className="questions">
        {questions.map((q, i) => (
          <li key={i} className="question">
            <span className="mark mark-small">{q.marks}</span>
            <label className="field">
              <span>{q.kind === 'mcq' ? 'Multiple choice' : 'Written answer'} question {i + 1}</span>
              <input value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} required />
            </label>
            {q.kind === 'mcq' && (
              <div className="options">
                {q.options.map((o, k) => (
                  <div key={k} className="option option-edit">
                    <input
                      type="radio"
                      name={`correct${i}`}
                      checked={q.correct === k}
                      onChange={() => setQ(i, { correct: k })}
                      aria-label={`Option ${k + 1} is the correct answer`}
                    />
                    <input value={o} placeholder={`Option ${k + 1}`} aria-label={`Question ${i + 1}, option ${k + 1}`} onChange={(e) => setOpt(i, k, e.target.value)} />
                  </div>
                ))}
                <p className="hint">Tick the circle next to the correct option.</p>
              </div>
            )}
            <div className="inline">
              <label className="field field-small">
                <span>Marks</span>
                <input type="number" min="0" step="1" value={q.marks} onChange={(e) => setQ(i, { marks: Number(e.target.value) })} />
              </label>
              {questions.length > 1 && (
                <button type="button" className="link-button" onClick={() => removeQ(i)}>Remove question</button>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" className="btn btn-plain" onClick={() => setQuestions((qs) => [...qs, blankMcq()])}>Add multiple choice</button>
        <button type="button" className="btn btn-plain" onClick={() => setQuestions((qs) => [...qs, blankText()])}>Add written question</button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save quiz'}</button>
      </div>
    </form>
  );
}
