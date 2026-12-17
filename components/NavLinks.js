'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function NavLinks({ links }) {
  const path = usePathname();
  return links.map((l) => {
    const current = path === l.href || (l.match && path.startsWith(l.match));
    return (
      <Link key={l.href} href={l.href} aria-current={current ? 'page' : undefined}>
        {l.label}
      </Link>
    );
  });
}
