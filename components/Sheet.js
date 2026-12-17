import Link from 'next/link';
import NavLinks from './NavLinks';
import Logo from './Logo';
import { ROLE_LABEL } from '@/lib/format';

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

// App shell: dark sidebar with brand, navigation and the signed-in person; content on the right.
export default function Sheet({ session, links = [], children, wide = false }) {
  if (!session) {
    return (
      <div className="bare">
        <Link href="/" className="brand"><Logo />Cheatchecker</Link>
        <main id="main" className="bare-main">{children}</main>
      </div>
    );
  }
  return (
    <div className="app">
      <a href="#main" className="skip">Skip to content</a>
      <aside className="side">
        <Link href="/" className="brand"><Logo />Cheatchecker</Link>
        <nav className="side-nav" aria-label="Main">
          <NavLinks links={links} />
        </nav>
        <div className="side-user">
          <span className="avatar" aria-hidden="true">{initials(session.name)}</span>
          <span className="side-who">
            <span className="side-name">{session.name}</span>
            <span className="side-role">{ROLE_LABEL[session.role] || session.role}</span>
          </span>
          <form action="/api/logout" method="post">
            <button type="submit" className="side-out">Log out</button>
          </form>
        </div>
      </aside>
      <main id="main" className={wide ? 'content content-wide' : 'content'}>
        {children}
      </main>
    </div>
  );
}
