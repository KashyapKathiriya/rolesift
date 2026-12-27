import '@fontsource-variable/geist';
import '@fontsource-variable/fira-code';
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Mark } from '@/components/Icon';
import { Nav } from '@/components/Nav';
import type { ReactNode } from 'react';

const description = 'Engineering openings from company job boards, deduplicated and scored against your skills.';
// Vercel sets this to the production domain, which makes share previews point at the right host.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'),
  title: { default: 'Rolesift: openings from the source, ranked for you', template: '%s | Rolesift' },
  description,
  openGraph: { siteName: 'Rolesift', type: 'website', description },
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
