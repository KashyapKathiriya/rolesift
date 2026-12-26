import '@fontsource-variable/geist';
import '@fontsource-variable/fira-code';
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Mark } from '@/components/Icon';
import { Nav } from '@/components/Nav';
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
          <div className="wrap">
            <Link href="/" className="brand"><Mark /> Rolesift</Link>
            <Nav />
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="wrap">
          Openings are read from the public Greenhouse, Lever and Ashby job boards of each company. Apply links go to the company&apos;s own page.
        </footer>
      </body>
    </html>
  );
}
