'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatClock } from '@/lib/format';

// Records seconds spent on each question (the one the student is working on)
// and how many times the student switched away from the tab.
export default function AttemptForm({ attemptId, questions, timeLimitMinutes, startedAt }) {
  const router = useRouter();
  const [values, setValues] = useState(() =>
    Object.fromEntries(questions.map((q) => [q.id, { optionId: null, text: '' }]))
  );
  const [active, setActive] = useState(questions[0]?.id ?? null);
  const seconds = useRef(Object.fromEntries(questions.map((q) => [q.id, 0])));
  const [now, setNow] = useState(() => Date.now());
  const [tabSwitches, setTabSwitches] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const activeRef = useRef(active);
  activeRef.current = active;
  const dirty = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState !== 'visible') return;
      const id = activeRef.current;
      if (id !== null) seconds.current[id] = (seconds.current[id] || 0) + 1;
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setTabSwitches((n) => n + 1);
    };
    const onLeave = (e) => {
      if (!dirty.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, []);

  function update(id, patch) {
    dirty.current = true;
    setActive(id);
    setConfirming(false);
    setValues((v) => ({ ...v, [id]: { ...v[id], ...patch } }));
  }

  const answered = questions.filter((q) =>
    q.kind === 'mcq' ? values[q.id].optionId : values[q.id].text.trim()
  ).length;
  const unanswered = questions.length - answered;

  const started = startedAt ? new Date(startedAt).getTime() : now;
  const left = timeLimitMinutes ? timeLimitMinutes * 60 - (now - started) / 1000 : null;
  const late = left !== null && left <= 0;
  const urgent = left !== null && left > 0 && left <= 120;

  async function handIn() {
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
      if (!res.ok && res.status !== 409) {
        throw new Error(data.todo ? `Query not written yet: ${data.todo}` : data.error || 'Could not hand in.');
      }
      dirty.current = false;
      router.refresh();
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'No connection. Your answers are still on this page, try again.'
          : err.message
      );
      setBusy(false);
      setConfirming(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!confirming) setConfirming(true);
    else handIn();
  }

  return (
    <form onSubmit={onSubmit}>
      <ol className="questions">
        {questions.map((q) => {
          const done = q.kind === 'mcq' ? values[q.id].optionId : values[q.id].text.trim();
          return (
            <li
              key={q.id}
              className={`question${q.id === active ? ' is-active' : ''}${done ? ' is-done' : ''}`}
              onFocusCapture={() => setActive(q.id)}
              onMouseDown={() => setActive(q.id)}
            >
              <span className="mark mark-small" aria-label={`${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}`}>
                {q.marks}
              </span>
              <fieldset className="plain">
                <legend className="prompt">
                  <span className="qnum">{q.position}.</span> {q.prompt}
                </legend>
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
                  <>
                    <textarea
                      className="ruled-textarea"
                      rows={6}
                      aria-label={`Answer to question ${q.position}`}
                      value={values[q.id].text}
                      onChange={(e) => update(q.id, { text: e.target.value })}
                      maxLength={5000}
                      spellCheck
                    />
                    <p className="count">
                      {values[q.id].text.trim() ? values[q.id].text.trim().split(/\s+/).length : 0} words
                    </p>
                  </>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      <div className="handin" role="region" aria-label="Hand in">
        <p className="handin-status" aria-live="polite">
          <strong>{answered} of {questions.length}</strong> answered
          {left !== null && (
            <span className={late ? 'late' : urgent ? 'urgent' : undefined}>
              {' · '}
              {late ? 'time is up, hand in now' : `${formatClock(left)} left`}
            </span>
          )}
          {tabSwitches > 0 && <span> · left the page {tabSwitches}×</span>}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        {confirming ? (
          <div className="actions">
            <span className="confirm-text">
              {unanswered > 0 ? `${unanswered} still blank. ` : ''}Hand in now? You can't change answers after this.
            </span>
            <button type="submit" className="btn" disabled={busy} autoFocus>
              {busy ? 'Handing in…' : 'Yes, hand in'}
            </button>
            <button type="button" className="link-button" onClick={() => setConfirming(false)} disabled={busy}>
              Keep writing
            </button>
          </div>
        ) : (
          <div className="actions">
            <button type="submit" className="btn">Hand in sheet</button>
          </div>
        )}
      </div>
    </form>
  );
}
