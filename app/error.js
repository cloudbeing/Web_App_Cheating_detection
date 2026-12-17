'use client';

export default function ErrorPage({ error, reset }) {
  return (
    <main className="bare-main solo">
      <header className="solo-head"><a href="/" className="brand">Cheatchecker</a></header>
      <h1>Something went wrong</h1>
      <p>{error?.message || 'The page could not be loaded.'}</p>
      {error?.digest && <p className="hint">Reference: {error.digest}</p>}
      <p className="hint">If this mentions the database, check DATABASE_URL and that db/schema.sql was run.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={() => reset()}>Try again</button>
      </div>
    </main>
  );
}
