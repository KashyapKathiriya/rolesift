import { z } from 'zod';
import { SOURCES } from '@rolesift/core';
import type { Sql } from '@rolesift/db';

const companyList = z.array(z.object({ name: z.string().min(1), source: z.enum(SOURCES), board: z.string().min(1) }));

/** companies.json is the source of truth; boards removed from it are deactivated. */
export async function syncCompanyList(sql: Sql, input: unknown) {
  const companies = companyList.parse(input);
  await sql.begin(async (tx) => {
    await tx`UPDATE companies SET active = false`;
    for (const c of companies) {
      await tx`
        INSERT INTO companies (name, source, board) VALUES (${c.name}, ${c.source}, ${c.board})
        ON CONFLICT (source, board) DO UPDATE SET name = excluded.name, active = true`;
    }
    await tx`
      UPDATE jobs SET closed_at = now() WHERE closed_at IS NULL
        AND company_id IN (SELECT id FROM companies WHERE NOT active)`;
  });
}
