import { redirect } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import Logo from '@/components/Logo';
import Circled from '@/components/Circled';
import { getSession } from '@/lib/session';
import { homeFor } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Log in' };

const STEPS = [
  ['Students hand in', 'Each quiz is saved in one transaction.'],
  ['PostgreSQL compares', 'Every pair, with pg_trgm and Levenshtein.'],
  ['Teacher decides', 'Students can challenge a decision.'],
];

export default function LoginPage() {
  const session = getSession();
  if (session) redirect(homeFor(session.role));
  return (
    <div className="login">
      <section className="login-hero" aria-labelledby="hero-h">
        <p className="brand brand-light"><Logo />Cheatchecker</p>

        <div className="hero-body">
          <h1 id="hero-h" className="hero-title">
            Every pair of answers, <span className="hero-hl">compared.</span>
          </h1>
          <p className="hero-lead">
            Online quizzes that point the teacher to answers that look copied, with the matching words highlighted.
          </p>

          <figure className="demo-match" aria-label="Example of a flagged pair, 85 out of 100 similar">
            <div className="demo-top">
              <Circled value={0.85} big />
              <div>
                <p className="demo-pair">Student A and Student B</p>
                <p className="demo-sub">Question 5 · written answer · <span className="demo-flag">flagged</span></p>
              </div>
            </div>
            <div className="demo-cols">
              <p>A <mark className="hl">transaction</mark> is <mark className="hl">all or nothing</mark>, so a <mark className="hl">failed step rolls back</mark> the others.</p>
              <p>The <mark className="hl">transaction</mark> runs <mark className="hl">all or nothing</mark>; if one <mark className="hl">failed step rolls back</mark>, the rest undo.</p>
            </div>
            <figcaption>Example only. Real pairs come from your quiz.</figcaption>
          </figure>
        </div>

        <ol className="hero-steps">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <span className="step-num" aria-hidden="true">{i + 1}</span>
              <span><strong>{title}</strong><br />{text}</span>
            </li>
          ))}
        </ol>
      </section>

      <main id="main" className="login-panel">
        <div className="login-box">
          <p className="brand login-mobile-brand"><Logo />Cheatchecker</p>
          <div className="login-card">
            <h2 className="login-title">Welcome back</h2>
            <p className="hint">Log in with your university email.</p>
            <LoginForm />
          </div>
          <p className="login-foot">Advance Database Systems project · UMT Lahore</p>
        </div>
      </main>
    </div>
  );
}
