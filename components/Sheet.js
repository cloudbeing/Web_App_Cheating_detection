import Link from 'next/link';

// The answer sheet: white page with the red margin line.
export default function Sheet({ session, links = [], children, wide = false }) {
  return (
    <main className={wide ? 'sheet sheet-wide' : 'sheet'}>
      <header className="sheet-head">
        <Link href="/" className="brand">Verbatim</Link>
        {session && (
          <nav className="head-nav">
            {links.map((l) => (
              <Link key={l.href} href={l.href}>{l.label}</Link>
            ))}
            <span className="who">{session.name}</span>
            <form action="/api/logout" method="post">
              <button type="submit" className="link-button">Log out</button>
            </form>
          </nav>
        )}
      </header>
      {children}
    </main>
  );
}
