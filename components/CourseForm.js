'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CourseForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [students, setStudents] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, title, students }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not create the course.');
      setMsg(`Course ${data.course.code} created, ${data.enrolled} of ${data.requested} students enrolled.`);
      setCode('');
      setTitle('');
      setStudents('');
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form">
      <div className="field-row">
        <label className="field field-small">
          <span>Code</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS-3012" required />
        </label>
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
      </div>
      <label className="field">
        <span>Student emails to enroll (one per line)</span>
        <textarea className="ruled-textarea" rows={3} value={students} onChange={(e) => setStudents(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      {msg && <p className="ok">{msg}</p>}
      <button type="submit" className="btn btn-plain" disabled={busy}>{busy ? 'Saving...' : 'Create course'}</button>
    </form>
  );
}
