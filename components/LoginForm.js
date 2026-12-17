'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const DEMO = [
  { email: 'teacher@cheatchecker.test', who: 'Sana Malik', role: 'Teacher: runs quizzes, reviews flagged pairs' },
  { email: 'student1@cheatchecker.test', who: 'Ali Raza', role: 'Student' },
  { email: 'student2@cheatchecker.test', who: 'Fatima Noor', role: 'Student' },
  { email: 'admin@cheatchecker.test', who: 'Exam Office', role: 'Admin: every quiz and the audit log' },
];

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef(null);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      router.replace(data.home);
      router.refresh();
    } catch (err) {
      setError(err.message === 'Failed to fetch' ? 'No connection. Check your internet and try again.' : err.message);
      setBusy(false);
    }
  }

  function pickDemo(d) {
    setEmail(d.email);
    setPassword('password123');
    setError('');
    passwordRef.current?.focus();
  }

  return (
    <>
      <form onSubmit={onSubmit} className="form" noValidate={false}>
        <label className="field">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>Password</span>
          <input ref={passwordRef} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="submit" className="btn" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
        </div>
      </form>

      <section className="block demo" aria-labelledby="demo-h">
        <h2 id="demo-h">Demo accounts</h2>
        <p className="hint">Pick one to fill the form. The password for all of them is password123.</p>
        <ul className="ruled">
          {DEMO.map((d) => (
            <li key={d.email} className="row">
              <button type="button" className="row-button" onClick={() => pickDemo(d)}>
                <span className="row-title">{d.who}</span>
                <span className="meta">{d.role} · {d.email}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="hint">Students 3 to 6 are student3@cheatchecker.test to student6@cheatchecker.test.</p>
      </section>
    </>
  );
}
