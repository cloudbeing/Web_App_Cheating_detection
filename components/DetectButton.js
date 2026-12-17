'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function DetectButton({ quizId, disabled = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function run() {
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const res = await fetch(`/api/quizzes/${quizId}/detect`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.todo ? `Query not written yet: ${data.todo}` : data.error || 'Check failed.');
      setMsg(`Compared ${data.pairsChecked} pairs. ${data.pairsFlagged} new ${data.pairsFlagged === 1 ? 'pair' : 'pairs'} flagged.`);
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="actions">
      <button type="button" className="btn" onClick={run} disabled={busy || disabled}>
        {busy ? 'Comparing every pair…' : 'Check for copying'}
      </button>
      <span aria-live="polite">
        {msg && <span className="ok">{msg}</span>}
        {error && <span className="error">{error}</span>}
      </span>
    </div>
  );
}
