import { redirect } from 'next/navigation';
import LoginForm from '@/components/LoginForm';
import Logo from '@/components/Logo';
import Circled from '@/components/Circled';
import { getSession } from '@/lib/session';
import { homeFor } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Log in' };

export default function LoginPage() {
  const session = getSession();
  if (session) redirect(homeFor(session.role));
  return (
    <div className="login">
      <section className="login-hero" aria-labelledby="hero-h">
        <p className="brand brand-light"><Logo />Cheatchecker</p>
        <h1 id="hero-h" className="hero-title">Every pair of answers, compared.</h1>
        <p className="hero-lead">
          Students take the quiz online. When they hand in, PostgreSQL compares every pair of students and shows the
          teacher the ones that look copied, with the matching words highlighted.
        </p>

        <figure className="demo-match" aria-label="Example of a flagged pair">
          <div className="demo-top">
            <Circled value={0.85} big />
            <div>
              <p className="demo-pair">Student A and Student B</p>
              <p className="demo-sub">Question 5 · written answer</p>
            </div>
          </div>
          <div className="demo-cols">
            <p>A <mark className="hl">transaction</mark> is <mark className="hl">all or nothing</mark>, so a <mark className="hl">failed step rolls back</mark> the others.</p>
            <p>The <mark className="hl">transaction</mark> runs <mark className="hl">all or nothing</mark>; if one <mark className="hl">failed step rolls back</mark>, the rest undo.</p>
          </div>
          <figcaption>Example only. Real pairs come from your quiz.</figcaption>
        </figure>

        <p className="hero-foot">Advance Database Systems · UMT Lahore</p>
      </section>

      <main id="main" className="login-panel">
        <div className="login-box">
          <h2 className="login-title">Log in</h2>
          <p className="hint">Use your university email, or pick a demo account below.</p>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
