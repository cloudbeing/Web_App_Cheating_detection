'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

function formatTime(total) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Records seconds spent on each question (the one the student is working on)
// and how many times the student switched away from the tab.
export default function AttemptForm({ attemptId, questions }) {
  const router = useRouter();
  const [values, setValues] = useState(() =>
    Object.fromEntries(questions.map((q) => [q.id, { optionId: null, text: '' }]))
  );
  const [active, setActive] = useState(questions[0]?.id ?? null);
  const seconds = useRef(Object.fromEntries(questions.map((q) => [q.id, 0])));
  const [elapsed, setElapsed] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const id = activeRef.current;
      if (id !== null) seconds.current[id] = (seconds.current[id] || 0) + 1;
      setElapsed((e) => e + 1);
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setTabSwitches((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  function update(id, patch) {
    setActive(id);
    setValues((v) => ({ ...v, [id]: { ...v[id], ...patch } }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const answers = questions.map((q) => ({
      questionId: q.id,
      optionId: q.kind === 'mcq' ? values[q.id].optionId : null,
      text: q.kind === 'text' ? values[q.id].text : null,
      seconds: seconds.current[q.id] || 0,
    }));
    try {
      const res = await fetch(`/api/attempts/${attemptId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, tabSwitches }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.todo ? `Query not written yet: ${data.todo}` : data.error || 'Could not submit.');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const unanswered = questions.filter((q) =>
    q.kind === 'mcq' ? !values[q.id].optionId : !values[q.id].text.trim()
  ).length;

  return (
    <form onSubmit={onSubmit}>
      <p className="timer">
        Time on this sheet {formatTime(elapsed)}
        {tabSwitches > 0 && <span> · left the page {tabSwitches} {tabSwitches === 1 ? 'time' : 'times'}</span>}
      </p>
      <ol className="questions">
        {questions.map((q) => (
          <li
            key={q.id}
            className={q.id === active ? 'question is-active' : 'question'}
            onFocusCapture={() => setActive(q.id)}
            onMouseDown={() => setActive(q.id)}
          >
            <span className="mark mark-small">{q.marks}</span>
            <p className="prompt">
              <span className="qnum">{q.position}.</span> {q.prompt}
            </p>
            {q.kind === 'mcq' ? (
              <div className="options">
                {q.options.map((o) => (
                  <label key={o.id} className="option">
                    <input
                      type="radio"
                      name={`q${q.id}`}
                      checked={values[q.id].optionId === o.id}
                      onChange={() => update(q.id, { optionId: o.id })}
                    />
                    <span>{o.body}</span>
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                className="ruled-textarea"
                rows={6}
                value={values[q.id].text}
                onChange={(e) => update(q.id, { text: e.target.value })}
                spellCheck
              />
            )}
          </li>
        ))}
      </ol>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Submitting...' : 'Hand in sheet'}</button>
        <span className="hint">
          {unanswered > 0 ? `${unanswered} unanswered. ` : ''}You can hand in only once.
        </span>
      </div>
    </form>
  );
}
