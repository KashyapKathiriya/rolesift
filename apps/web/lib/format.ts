export const ROLE_LABELS: Record<string, string> = {
  fullstack: 'Full stack', frontend: 'Frontend', backend: 'Backend', software: 'Software, general',
  mobile: 'Mobile', data: 'Data', ml: 'Machine learning', devops: 'DevOps and platform', other: 'Other',
};

export const COUNTRIES: [string, string][] = [
  ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['DE', 'Germany'],
  ['IE', 'Ireland'], ['NL', 'Netherlands'], ['SG', 'Singapore'], ['AU', 'Australia'], ['AE', 'UAE'], ['JP', 'Japan'],
];

export function age(iso: string | null) {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) {
    const minutes = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
    return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)}h ago`;
  }
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

export function salary(s: { min: number | null; max: number | null; currency: string | null; interval: string | null } | null) {
  if (!s) return '';
  const f = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
  const range = [s.min, s.max].filter((n): n is number => n !== null).map(f).join(' to ');
  return `${s.currency ?? ''} ${range}`.trim();
}
