import Link from 'next/link';
import NavLinks from './NavLinks';
import { ROLE_LABEL } from '@/lib/format';

// The answer sheet: white page with the red margin line.
export default function Sheet({ session, links = [], children, wide = false }) {
  return (
    <>
      <a href="#main" className="skip">Skip to the sheet</a>
      <main id="main" className={wide ? 'sheet sheet-wide' : 'sheet'}>
        <header className="sheet-head">
          <Link href="/" className="brand">Cheatchecker</Link>
          {session && (
            <nav className="head-nav" aria-label="Main">
              <NavLinks links={links} />
              <span className="who">
                {session.name} <span className="role">{ROLE_LABEL[session.role] || session.role}</span>
              </span>
              <form action="/api/logout" method="post">
                <button type="submit" className="link-button">Log out</button>
              </form>
            </nav>
          )}
        </header>
        {children}
      </main>
    </>
  );
}
