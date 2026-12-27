import '@fontsource-variable/geist';
import '@fontsource-variable/fira-code';
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Mark } from '@/components/Icon';
import { Nav } from '@/components/Nav';
import { DESCRIPTION, SITE_URL } from '@/lib/site';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: 'Rolesift',
  title: { default: 'Rolesift: openings from the source, ranked for you', template: '%s | Rolesift' },
  description: DESCRIPTION,
  openGraph: { siteName: 'Rolesift', type: 'website', description: DESCRIPTION },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#content">Skip to content</a>
        <header>
          <div className="wrap">
            <Link href="/" className="brand"><Mark /> Rolesift</Link>
            <Nav />
          </div>
        </header>
        <main id="content" className="wrap">{children}</main>
        <footer className="wrap">
          Openings are read from the public Greenhouse, Lever and Ashby job boards of each company. Apply links go to the company&apos;s own page.
        </footer>
      </body>
    </html>
  );
}
