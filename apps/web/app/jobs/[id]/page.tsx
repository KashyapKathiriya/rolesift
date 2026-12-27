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
  const { job } = await load(params);
  if (!job) return { title: 'Job' };
  const title = `${job.title} at ${job.company}`;
  const description = `${[job.locations.slice(0, 3).join(', '), job.skills.slice(0, 6).join(', ')].filter(Boolean).join('. ')}`;
  return { title, description, openGraph: { title, description } };
}

export default async function Page({ params }: Props) {
  const { id, job } = await load(params);
  return <JobView id={id} initial={job} />;
}
