'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AppealDecision({ appealId }) {
  const router = useRouter();
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function decide(decision) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/appeals/${appealId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, response }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the decision.');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="review">
      <label className="field">
        <span>Reply to the student</span>
        <textarea className="ruled-textarea" rows={2} value={response} onChange={(e) => setResponse(e.target.value)} />
      </label>
      <div className="actions">
        <button type="button" className="btn" disabled={busy} onClick={() => decide('accepted')}>
          Accept, clear the pair
        </button>
        <button type="button" className="btn btn-plain" disabled={busy} onClick={() => decide('rejected')}>
          Reject, keep the decision
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
