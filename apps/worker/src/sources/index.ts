import { z } from 'zod';
import { decodeEntities, htmlToText, parsePlace, type RawPosting, type Source, type Workplace } from '@rolesift/core';

/*
 * One adapter per job board vendor. Each validates the response with zod so a
 * changed upstream shape fails loudly for that board instead of writing junk.
 * All three are the vendors' public, unauthenticated job board APIs.
 */

const text = z.string().nullish();
const url = z.url({ protocol: /^https?$/ });

const greenhouse = z.object({
  jobs: z.array(z.object({
    id: z.number(),
    title: z.string(),
    absolute_url: url,
    content: text,
    first_published: text,
    updated_at: text,
    location: z.object({ name: text }).nullish(),
    offices: z.array(z.object({ name: text, location: text })).nullish(),
    departments: z.array(z.object({ name: text })).nullish(),
  })),
});

const lever = z.array(z.object({
  id: z.string(),
  text: z.string(),
  hostedUrl: url,
  applyUrl: url.nullish(),
  createdAt: z.number().nullish(),
  country: text,
  workplaceType: text,
  categories: z.object({
    location: text, commitment: text, department: text, team: text,
    allLocations: z.array(z.string()).nullish(),
  }).nullish(),
  descriptionPlain: text,
  additionalPlain: text,
  lists: z.array(z.object({ text: text, content: text })).nullish(),
  salaryRange: z.object({ min: z.number().nullish(), max: z.number().nullish(), currency: text, interval: text }).nullish(),
}));

const ashby = z.object({
  jobs: z.array(z.object({
    id: z.string().nullish(),
    title: z.string(),
    jobUrl: url,
    applyUrl: url.nullish(),
    isListed: z.boolean().nullish(),
    isRemote: z.boolean().nullish(),
    workplaceType: text,
    location: text,
    secondaryLocations: z.array(z.object({ location: text })).nullish(),
    address: z.object({ postalAddress: z.object({ addressCountry: text }).nullish() }).nullish(),
    department: text,
    team: text,
    employmentType: text,
    publishedAt: text,
    descriptionPlain: text,
    descriptionHtml: text,
    compensation: z.object({
      summaryComponents: z.array(z.object({
        compensationType: text, interval: text, currencyCode: text,
        minValue: z.number().nullish(), maxValue: z.number().nullish(),
      })).nullish(),
    }).nullish(),
  })),
});

const workplace = (value: string | null | undefined): Workplace => {
  const v = value?.toLowerCase().replace(/[^a-z]/g, '');
  return v === 'remote' || v === 'hybrid' || v === 'onsite' ? v : 'unknown';
};

const date = (value: string | number | null | undefined) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

const list = (...values: (string | null | undefined)[]) => values.filter((v): v is string => Boolean(v?.trim()));

const namesPlace = (value: string) => {
  const place = parsePlace([value], 'unknown');
  return place.countries.length > 0 || place.regions.length > 0;
};

export interface Adapter {
  url(board: string): string;
  parse(body: unknown): RawPosting[];
}

export const adapters: Record<Source, Adapter> = {
  greenhouse: {
    url: (board) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`,
    parse: (body) => greenhouse.parse(body).jobs.map((j) => {
      // `location` is free text such as "Bengaluru" or "Remote"; offices add the country.
      const primary = j.location?.name;
      const offices = (j.offices ?? []).flatMap((o) => list(o.location ?? o.name));
      return {
        externalId: String(j.id),
        title: j.title,
        url: j.absolute_url,
        applyUrl: j.absolute_url,
        // Offices are consulted only when the posting's own location names no place
        // ("Hybrid", "Distributed"), because companies often attach every office to every job.
        locations: primary && namesPlace(primary) ? [primary] : list(primary, ...offices),
        // A bare "Hybrid" or "Distributed" says how, and the offices then say where.
        workplaceHint: /^hybrid$/i.test(primary?.trim() ?? '') ? 'hybrid'
          : /^(distributed|remote)$/i.test(primary?.trim() ?? '') ? 'remote'
          : /^in[- ]office$/i.test(primary?.trim() ?? '') ? 'onsite' : 'unknown',
        countryHints: [],
        department: j.departments?.[0]?.name ?? null,
        employmentType: null,
        salary: null,
        // Greenhouse returns the HTML entity-escaped.
        descriptionText: htmlToText(decodeEntities(j.content ?? '')),
        postedAt: date(j.first_published ?? j.updated_at),
      };
    }),
  },

  lever: {
    url: (board) => `https://api.lever.co/v0/postings/${encodeURIComponent(board)}?mode=json`,
    parse: (body) => lever.parse(body).map((j) => ({
      externalId: j.id,
      title: j.text,
      url: j.hostedUrl,
      applyUrl: j.applyUrl ?? j.hostedUrl,
      locations: j.categories?.allLocations?.length ? j.categories.allLocations : list(j.categories?.location),
      workplaceHint: workplace(j.workplaceType),
      countryHints: list(j.country),
      department: j.categories?.department ?? j.categories?.team ?? null,
      employmentType: j.categories?.commitment ?? null,
      salary: j.salaryRange
        ? { min: j.salaryRange.min ?? null, max: j.salaryRange.max ?? null, currency: j.salaryRange.currency ?? null, interval: j.salaryRange.interval ?? null }
        : null,
      descriptionText: [
        j.descriptionPlain ?? '',
        ...(j.lists ?? []).map((l) => `${l.text ?? ''}\n${htmlToText(l.content ?? '')}`),
        j.additionalPlain ?? '',
      ].join('\n\n').trim(),
      postedAt: date(j.createdAt),
    })),
  },

  ashby: {
    url: (board) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`,
    parse: (body) => ashby.parse(body).jobs.filter((j) => j.isListed !== false).map((j) => {
      const pay = j.compensation?.summaryComponents?.find((c) => c.compensationType === 'Salary');
      const hint = workplace(j.workplaceType);
      return {
        externalId: j.id ?? j.jobUrl.split('/').pop()!,
        title: j.title,
        url: j.jobUrl,
        applyUrl: j.applyUrl ?? j.jobUrl,
        locations: list(j.location, ...(j.secondaryLocations ?? []).map((l) => l.location)),
        workplaceHint: hint === 'unknown' && j.isRemote ? 'remote' : hint,
        countryHints: [],
        department: j.department ?? j.team ?? null,
        employmentType: j.employmentType ?? null,
        salary: pay ? { min: pay.minValue ?? null, max: pay.maxValue ?? null, currency: pay.currencyCode ?? null, interval: pay.interval ?? null } : null,
        descriptionText: j.descriptionPlain ?? htmlToText(j.descriptionHtml ?? ''),
        postedAt: date(j.publishedAt),
      };
    }),
  },
};
