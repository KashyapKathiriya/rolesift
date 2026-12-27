import { scoreJob, type Profile } from '@rolesift/core';
import { candidateJobs, type Sql } from '@rolesift/db';

// A job's first_seen_at is when its board's transaction began, which can precede the last check.
// Looking a little further back is safe because an alert is recorded only once per role.
const OVERLAP_MS = 10 * 60_000;

/**
 * Scores jobs first seen since each profile was last checked and records the
 * ones over its threshold. The primary key on (user, group_key) means a role
 * reposted in another city or re-added later is never announced twice.
 */
export async function recordMatches(sql: Sql): Promise<number> {
  const profiles = await sql<(Profile & { userId: string; minScore: number; through: Date })[]>`
    SELECT user_id AS "userId", skills, roles, countries, cities, remote, years::float AS years, exclude,
           min_score AS "minScore", matched_through AS through
    FROM profiles WHERE cardinality(skills) > 0 OR cardinality(roles) > 0`;
  let recorded = 0;
  for (const profile of profiles) {
    const [{ now }] = await sql<[{ now: Date }]>`SELECT now() AS now`;
    for (const job of await candidateJobs(sql, profile, new Date(profile.through.getTime() - OVERLAP_MS))) {
      const match = scoreJob(job, profile);
      if (!match || match.score < profile.minScore) continue;
      const result = await sql`
        INSERT INTO alerts (user_id, group_key, job_id, score)
        VALUES (${profile.userId}, ${job.groupKey}, ${job.id}, ${match.score})
        ON CONFLICT DO NOTHING`;
      recorded += result.count;
    }
    await sql`UPDATE profiles SET matched_through = ${now} WHERE user_id = ${profile.userId}`;
  }
  return recorded;
}

export type Send = (chatId: string, text: string) => Promise<void>;

export const telegramSender = (token: string): Send => async (chatId, text) => {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Telegram HTTP ${res.status}`);
};

/** One digest message per user. Alerts are marked sent only after Telegram accepts them. */
export async function sendAlerts(sql: Sql, send: Send): Promise<number> {
  const rows = await sql<{ userId: string; chatId: string; groupKey: string; score: number; title: string; company: string; url: string }[]>`
    SELECT a.user_id AS "userId", p.telegram_chat_id AS "chatId", a.group_key AS "groupKey", a.score,
           j.title, c.name AS company, j.url
    FROM alerts a
    JOIN profiles p ON p.user_id = a.user_id
    JOIN jobs j ON j.id = a.job_id
    JOIN companies c ON c.id = j.company_id
    WHERE a.sent_at IS NULL AND p.telegram_chat_id IS NOT NULL AND j.closed_at IS NULL
    ORDER BY a.user_id, a.score DESC`;
  let sent = 0;
  for (const [userId, mine] of Map.groupBy(rows, (r) => r.userId)) {
    const top = mine.slice(0, 10);
    const lines = top.map((r) => `${r.score}  ${r.title}, ${r.company}\n${r.url}`);
    const more = mine.length > top.length ? `\n\n${mine.length - top.length} more are in your feed.` : '';
    try {
      await send(mine[0]!.chatId, `New matches on Rolesift\n\n${lines.join('\n\n')}${more}`);
      await sql`UPDATE alerts SET sent_at = now() WHERE user_id = ${userId} AND group_key = ANY(${mine.map((r) => r.groupKey)}::text[])`;
      sent++;
    } catch (error) {
      console.error(`alert for ${userId}: ${error instanceof Error ? error.message : error}`);
    }
  }
  return sent;
}
