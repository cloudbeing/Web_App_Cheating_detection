'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AppealForm({ flagId }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const length = reason.trim().length;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/flags/${flagId}/appeal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send your challenge.');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form">
      <label className="field">
        <span>Why is this decision wrong? Tell your teacher how you wrote your answers.</span>
        <textarea
          className="ruled-textarea"
          rows={5}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={2000}
          required
          aria-describedby="appeal-hint"
        />
      </label>
      <p id="appeal-hint" className="count">
        {length < 20 ? `At least 20 characters (${length} so far)` : `${length} / 2000`}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="btn" disabled={busy || length < 20}>
          {busy ? 'Sending…' : 'Send challenge'}
        </button>
        <span className="hint">You can challenge a decision once.</span>
      </div>
    </form>
  );
}
