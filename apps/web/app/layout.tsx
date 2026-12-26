import '@fontsource-variable/roboto';
import '@fontsource-variable/fira-code';
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: { default: 'Rolesift', template: '%s | Rolesift' },
  description: 'Engineering openings from company job boards, deduplicated and scored against your skills.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="brand">Rolesift</Link>
          <nav>
            <Link href="/">Jobs</Link>
            <Link href="/matches">Matches</Link>
            <Link href="/tracker">Tracker</Link>
            <Link href="/account">Account</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>
          Openings are read from the public Greenhouse, Lever and Ashby job boards of each company. Apply links go to the company&apos;s own page.
        </footer>
      </body>
    </html>
  );
}
