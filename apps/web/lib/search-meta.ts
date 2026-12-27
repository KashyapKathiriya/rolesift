import type { Metadata } from 'next';
import { COUNTRIES, ROLE_LABELS } from './format';
import { DESCRIPTION } from './site';

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '');

/**
 * Role, country and page make listings worth finding, each at one canonical address.
 * Free text, company and remote combinations are endless, so search engines skip them.
 */
export function listingMetadata(params: Record<string, string | string[] | undefined>): Metadata {
  const role = one(params.role);
  const country = one(params.country);
  const page = Math.floor(Number(one(params.page))) || 1;
  const roleName = role !== 'other' && Object.hasOwn(ROLE_LABELS, role) ? ROLE_LABELS[role] : undefined;
  const countryName = COUNTRIES.find(([code]) => code === country)?.[1];

  const query = new URLSearchParams();
  if (roleName) query.set('role', role);
  if (countryName) query.set('country', country);
  if (page > 1 && page <= 500) query.set('page', String(page));
  const canonical = query.size ? `/?${query}` : '/';

  if (one(params.q) || one(params.company) || one(params.remote)) return { robots: { index: false, follow: true } };

  const kind = roleName ? `${role === 'software' ? 'Software' : roleName} engineering jobs` : 'Engineering jobs';
  const heading = `${kind}${countryName ? ` in ${countryName}` : ''}${page > 1 ? `, page ${page}` : ''}`;
  const filtered = canonical !== '/';
  const description = filtered ? `${heading}, read from company job boards and scored against your skills.` : DESCRIPTION;
  return {
    ...(filtered && { title: heading }),
    description,
    alternates: { canonical },
    openGraph: { type: 'website', siteName: 'Rolesift', url: canonical, description, ...(filtered && { title: heading }), images: '/opengraph-image' },
  };
}
