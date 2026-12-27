import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JobView, type Detail } from '@/components/JobView';
import { fetchPublic } from '@/lib/server';

type Props = { params: Promise<{ id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();
  const res = await fetchPublic<Detail>(`/v1/jobs/${id}`);
  if (res.status === 404) notFound();
  return { id, job: res.data };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, job } = await load(params);
  if (!job) return { title: 'Job' };
  const title = `${job.title} at ${job.company}`;
  const where = job.locations.slice(0, 3).join(', ');
  const skills = job.skills.slice(0, 6).join(', ');
  const description = [`${title}${where ? ` in ${where}` : ''}.`, skills && `Skills: ${skills}.`].filter(Boolean).join(' ');
  const url = `/jobs/${id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'Rolesift', url, title, description, images: '/opengraph-image' },
    // A closed posting should drop out of search results.
    ...(job.closed && { robots: { index: false, follow: true } }),
  };
}

// No JobPosting markup on purpose: search engines require the full description and allow it only
// for the employer's own posting. These pages show an excerpt and link to the company.
export default async function Page({ params }: Props) {
  const { id, job } = await load(params);
  return <JobView id={id} initial={job} />;
}
