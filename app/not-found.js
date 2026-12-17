import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="bare-main solo">
      <header className="solo-head"><Link href="/" className="brand">Cheatchecker</Link></header>
      <h1>Page not found</h1>
      <p>This page does not exist, or it is not yours to see.</p>
      <p><Link href="/">Back to your quizzes</Link></p>
    </main>
  );
}
