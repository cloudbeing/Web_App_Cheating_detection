'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const DEMO = [
  { email: 'teacher@cheatchecker.test', who: 'Sana Malik', role: 'Teacher' },
  { email: 'student1@cheatchecker.test', who: 'Ali Raza', role: 'Student' },
  { email: 'student2@cheatchecker.test', who: 'Fatima Noor', role: 'Student' },
  { email: 'admin@cheatchecker.test', who: 'Exam Office', role: 'Exam office' },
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
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
        </div>
      </form>

      <section className="demo" aria-labelledby="demo-h">
        <h3 id="demo-h">Try a demo account</h3>
        <ul className="demo-list">
          {DEMO.map((d) => (
            <li key={d.email}>
              <button
                type="button"
                className="demo-card"
                onClick={() => pickDemo(d)}
                aria-pressed={email === d.email}
                title={d.email}
              >
                <span className="demo-avatar" aria-hidden="true">{d.who.split(' ').map((w) => w[0]).join('')}</span>
                <span className="demo-text">
                  <span className="demo-name">{d.who}</span>
                  <span className="demo-role">{d.role}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="hint demo-note">Password for every demo account: <strong>password123</strong>. Students 3 to 6 log in as student3@ to student6@cheatchecker.test.</p>
      </section>
    </>
  );
}
