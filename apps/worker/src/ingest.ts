import { normalizePosting, type NormalizedPosting, type Source } from '@rolesift/core';
import type { Sql } from '@rolesift/db';
import { adapters } from './sources/index.ts';

export interface Company { id: number; name: string; source: Source; board: string }
export interface Counts { added: number; updated: number; closed: number }
export type FetchJson = (url: string) => Promise<unknown>;

export const fetchJson: FetchJson = async (url) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/json', 'user-agent': 'rolesift/1.0 (job board indexer)' },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) return await res.json();
      // A missing board will not come back by retrying.
      if (res.status < 500 && res.status !== 429) throw new PermanentError(`HTTP ${res.status}`);
      throw new Error(`HTTP ${res.status}`);
    } catch (error) {
      if (error instanceof PermanentError || attempt === 3) throw error;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
};
class PermanentError extends Error {}

/**
 * Brings one company's postings in line with what its board shows now.
 * The whole board is applied in one transaction. Postings that disappeared are
 * closed, never deleted, so tracked applications keep pointing at them.
 */
export async function syncCompany(sql: Sql, company: Company, fetcher: FetchJson = fetchJson): Promise<Counts> {
  const postings = adapters[company.source]
    .parse(await fetcher(adapters[company.source].url(company.board)))
    .map((p) => normalizePosting(company.name, p));

  return sql.begin(async (tx) => {
    const existing = await tx<{ externalId: string; contentHash: string; closed: boolean }[]>`
      SELECT external_id AS "externalId", content_hash AS "contentHash", closed_at IS NOT NULL AS closed
      FROM jobs WHERE company_id = ${company.id}`;
    const known = new Map(existing.map((e) => [e.externalId, e]));
    const open = existing.filter((e) => !e.closed).length;

    // A board that suddenly returns nothing is more likely broken than emptied.
    if (postings.length === 0 && open > 5) throw new Error(`board returned no jobs, ${open} were open`);

    const counts: Counts = { added: 0, updated: 0, closed: 0 };
    const unchanged: string[] = [];
    for (const p of new Map(postings.map((x) => [x.externalId, x])).values()) {
      const before = known.get(p.externalId);
      if (before && before.contentHash === p.contentHash && !before.closed) {
        unchanged.push(p.externalId);
        continue;
      }
      await upsert(tx as unknown as Sql, company.id, p);
      counts[before ? 'updated' : 'added']++;
    }
    await tx`UPDATE jobs SET last_seen_at = now() WHERE company_id = ${company.id} AND external_id = ANY(${unchanged}::text[])`;

    const seen = postings.map((p) => p.externalId);
    const closed = await tx`
      UPDATE jobs SET closed_at = now()
      WHERE company_id = ${company.id} AND closed_at IS NULL AND NOT (external_id = ANY(${seen}::text[]))`;
    counts.closed = closed.count;
    await tx`UPDATE companies SET last_success_at = now(), last_error = NULL WHERE id = ${company.id}`;
    return counts;
  });
}

function upsert(sql: Sql, companyId: number, p: NormalizedPosting) {
  const row = {
    company_id: companyId, external_id: p.externalId, title: p.title, url: p.url, apply_url: p.applyUrl,
    location_raw: p.locationRaw, workplace: p.workplace, countries: p.countries, regions: p.regions, cities: p.cities,
    department: p.department, employment_type: p.employmentType,
    salary_min: p.salary?.min ?? null, salary_max: p.salary?.max ?? null,
    salary_currency: p.salary?.currency ?? null, salary_interval: p.salary?.interval ?? null,
    description: p.descriptionText, skills: p.skills, role: p.role, seniority: p.seniority,
    min_years: p.minYears, group_key: p.groupKey, content_hash: p.contentHash, posted_at: p.postedAt,
  };
  const { company_id: _c, external_id: _e, ...changes } = row;
  return sql`
    INSERT INTO jobs ${sql(row)}
    ON CONFLICT (company_id, external_id) DO UPDATE
    SET ${sql(changes)}, last_seen_at = now(), closed_at = NULL`;
}

/** Runs every active board with bounded concurrency. One failure never stops the rest. */
export async function ingestAll(sql: Sql, fetcher: FetchJson = fetchJson, concurrency = 4) {
  const [run] = await sql<{ id: string }[]>`INSERT INTO ingest_runs DEFAULT VALUES RETURNING id`;
  const queue = await sql<Company[]>`SELECT id, name, source, board FROM companies WHERE active ORDER BY id`;
  const total = { added: 0, updated: 0, closed: 0, ok: 0, failed: 0 };

  await Promise.all(Array.from({ length: concurrency }, async () => {
    for (let company = queue.shift(); company; company = queue.shift()) {
      try {
        const c = await syncCompany(sql, company, fetcher);
        total.added += c.added; total.updated += c.updated; total.closed += c.closed; total.ok++;
      } catch (error) {
        total.failed++;
        const message = error instanceof Error ? error.message.slice(0, 500) : String(error);
        console.error(`${company.name}: ${message}`);
        await sql`UPDATE companies SET last_error = ${message} WHERE id = ${company.id}`;
      }
    }
  }));

  // Keeps the free database small. Anything a person is tracking is kept for good.
  await sql`
    DELETE FROM jobs j WHERE j.closed_at < now() - interval '90 days'
      AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id)`;

  await sql`
    UPDATE ingest_runs SET finished_at = now(), companies_ok = ${total.ok}, companies_failed = ${total.failed},
      added = ${total.added}, updated = ${total.updated}, closed = ${total.closed}
    WHERE id = ${run!.id}`;
  return total;
}
