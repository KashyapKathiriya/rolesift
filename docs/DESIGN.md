# Design notes

## Shape

```
company boards --> worker (hourly, GitHub Actions) --> Postgres <-- API (Fastify) <-- web (Next.js)
```

The worker and the API never call each other. They share a database and the `core` package. Ingestion can fail or run late without affecting reads, and the API can sleep without missing a run.

## Decisions

**A scheduled process, not a queue.** The work is one batch an hour over a few dozen boards. A queue and Redis would add a service that has no free always-on home and nothing to do for 59 minutes. Concurrency is bounded inside the process. If boards grew into the thousands, per-board jobs on a queue would be the next step.

**GitHub Actions as the scheduler.** Vercel's Hobby cron runs once a day. The cost: scheduled workflows can start late, and GitHub disables them in a public repository after 60 days without activity.

**Close, never delete on sight.** A posting missing from a successful fetch is marked closed, so a tracked application still has something to point at. A failed fetch closes nothing. An empty board that had more than five openings is treated as a failure. Closed, untracked rows are purged after 90 days.

**One transaction per board.** Readers never see a half-applied board. A content hash skips rows that did not change, which keeps writes and dead tuples low.

**Deduplication by role.** Companies often post one role once per city. Postings from the same company with the same title (minus location suffixes) and the same opening 600 characters of description share a group key. Lists and alerts work on groups. The risk is merging two roles that really differ only further down the description.

**Rules for matching, not a model.** Skills come from a dictionary and the score is a sum of five visible parts: role 30, skills 40, experience 20, freshness 10, and a location penalty. Roles three or more years above the person, or two levels up, are capped at 50 so skill overlap alone cannot rank them highly. Every result can be explained and tested, it costs nothing per request, and no profile leaves the server. It misses skills phrased in unexpected ways.

**Location is a filter, not a score.** "Remote" often means remote within one country. Postings restricted to other places are removed. Postings that say only "Remote" are kept, marked, and pushed down.

**Coarse in SQL, exact in code.** SQL narrows by skill and role overlap and by country. The scoring function then runs over that set, and is the same function the alert worker uses. Scoring on every request is fine at this size; it would need precomputing for many more postings.

**Postgres full-text search.** A generated `tsvector` column weights title over location over description. No separate search service to run or keep in sync.

**Contract from the code.** Zod schemas validate requests, serialise responses and generate the OpenAPI document. The frontend's types are generated from it, and CI fails if they drift.

**Same-origin proxy.** The two apps are on different domains, where a session cookie would be third-party and often blocked. Next.js forwards `/api/*` to the API, so the cookie is first-party, `HttpOnly` and `SameSite=Lax`. Writes from any other origin are refused.

**Sessions in the database.** An opaque random token, stored hashed. Sign-out and account deletion take effect at once, which a stateless JWT would not.

**Excerpts, not copies.** The app shows part of a description and links to the company for the rest. The excerpt starts at the first heading or sentence about the role, so it is not spent on the company introduction. This is pattern matching and will sometimes miss.

**Logos ship with the app.** Marks come from the `simple-icons` package, so no visitor request goes to a logo service. Companies it does not cover get initials.

## Known limits

- Emails are not verified and there is no password reset.
- Rate limiting is in memory and keyed on a forwarded address, which a direct caller can forge. Concurrency caps on matching and password hashing, and a per-account limit on failed sign-ins, do not depend on it.
- Paging uses `OFFSET`, which is fine for thousands of rows and not for millions.
- As a serverless function the API takes a moment longer on the first request after a quiet spell, and its rate limits and concurrency caps apply per instance.
- Only companies that use Greenhouse, Lever or Ashby are covered.
