'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ReviewButtons({ flagId, status, note: initialNote }) {
  const router = useRouter();
  const [note, setNote] = useState(initialNote || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function decide(decision) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/flags/${flagId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the decision.');
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="review">
      <label className="field">
        <span>Note for the record</span>
        <textarea className="ruled-textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="actions">
        <button type="button" className="btn" disabled={busy} onClick={() => decide('confirmed')}>Confirm copying</button>
        <button type="button" className="btn btn-plain" disabled={busy} onClick={() => decide('dismissed')}>Dismiss</button>
        {status !== 'pending' && (
          <button type="button" className="link-button" disabled={busy} onClick={() => decide('pending')}>Reopen</button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
