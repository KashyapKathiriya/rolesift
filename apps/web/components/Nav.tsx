'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [['/', 'Jobs'], ['/matches', 'Matches'], ['/tracker', 'Tracker'], ['/account', 'Account']] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {LINKS.map(([href, label]) => {
        const active = href === '/' ? path === '/' || path.startsWith('/jobs') : path.startsWith(href);
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
