'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const LINKS = [['/', 'Jobs'], ['/matches', 'Matches'], ['/tracker', 'Tracker'], ['/account', 'Account']] as const;

let first: string | undefined;
let moved = false;
/** Whether "back" would stay inside the app. */
export const cameFromApp = () => moved;

export function Nav() {
  const path = usePathname();
  useEffect(() => {
    first ??= path;
    moved ||= path !== first;
  }, [path]);
  return (
    <nav aria-label="Main">
      {LINKS.map(([href, label]) => {
        const active = href === '/' ? path === '/' || path.startsWith('/jobs') : path.startsWith(href);
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</Link>;
      })}
    </nav>
  );
}
