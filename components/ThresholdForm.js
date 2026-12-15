'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ThresholdForm({ quizId, threshold, isOpen }) {
  const router = useRouter();
  const [value, setValue] = useState(String(threshold));
  const [msg, setMsg] = useState('');

  async function save(patch) {
    setMsg('');
    const res = await fetch(`/api/quizzes/${quizId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    setMsg(res.ok ? 'Saved.' : data.error || 'Could not save.');
    if (res.ok) router.refresh();
  }

  return (
    <div className="inline">
      <label className="field field-small">
        <span>Flag at similarity of</span>
        <input type="number" min="0.01" max="1" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <button type="button" className="btn btn-plain" onClick={() => save({ threshold: Number(value) })}>Save</button>
      <button type="button" className="link-button" onClick={() => save({ isOpen: !isOpen })}>
        {isOpen ? 'Close quiz to students' : 'Open quiz to students'}
      </button>
      {msg && <span className="hint">{msg}</span>}
    </div>
  );
}
