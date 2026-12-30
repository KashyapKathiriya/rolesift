# Rolesift

Engineering openings read straight from company job boards, deduplicated, and scored against your skills. It has a private Atom feed and Telegram alerts for new matches, and a tracker for the roles you apply to.

## Layout

| Path | What it is |
| --- | --- |
| `apps/api` | Fastify REST API. Publishes an OpenAPI document. |
| `apps/worker` | Hourly ingestion and alerts. Runs as a one-shot process. |
| `apps/web` | Next.js frontend. Talks only to the API, through a client typed from the OpenAPI document. |
| `packages/core` | Parsing, classification and scoring. Pure functions, no I/O. |
| `packages/db` | SQL migrations and shared queries. |

## Run it locally

Needs Node 22, pnpm 10 and Docker.

```bash
pnpm install
docker compose up -d
export DATABASE_URL=postgres://rolesift:rolesift@localhost:5432/rolesift
pnpm ingest      # creates the schema and reads every board in apps/worker/companies.json
pnpm dev:api     # http://localhost:4000
pnpm dev:web     # http://localhost:3000, in a second terminal
```

## Test

Tests need a throwaway database, `rolesift_test`, because they drop its schema.

```bash
docker compose exec db createdb -U rolesift rolesift_test
pnpm test
pnpm typecheck
```

After changing an API route, run `pnpm gen:client` and commit the result. CI fails if it is stale.

## Deploy on free tiers

Two Vercel projects from this one repository, with a Neon database. Neither step needs code changes.

1. **Database (Neon).** In Vercel's Storage tab, add Neon from the marketplace (or create a project at [console.neon.tech](https://console.neon.tech)). Choose AWS Singapore, where the API runs. Copy the pooled connection string, the one with `-pooler` in the host name.
2. **First ingest (GitHub).** In this repository go to Settings, Secrets and variables, Actions, and add `DATABASE_URL` with that string. Then open Actions, Ingest, Run workflow. It creates the schema and loads every board. The first run can take about 15 minutes because the runner is far from the database; if it is stopped, run it again and it carries on. The log ends with a line such as `{"added":7624,...,"failed":0}`.
3. **API (first Vercel project).** Import the repository, set Root Directory to `apps/api` and add `DATABASE_URL`. Deploy. `https://YOUR-API.vercel.app/health` returns `{"ok":true}`.
4. **Website (second Vercel project).** Import the repository again, set Root Directory to `apps/web` and add `API_URL` = `https://YOUR-API.vercel.app`. Deploy.
5. **Connect the two.** On the API project add `WEB_ORIGIN` = the website's production domain (under the project's Domains, and the address you share), exactly, with `https://` and no trailing slash, then redeploy it. Without it, sign-in and saving return 403.
6. **Check.** Open the website, create an account, save a role, and see it under Tracker.

`API_URL` is read at build time, so redeploy the website if you change it.

The API also runs as an ordinary Node server on any host (`pnpm --filter @rolesift/api start`); `render.yaml` sets that up on Render, whose free plan sleeps after 15 idle minutes. If you use it, ping `/ping`, not `/health`, to keep it awake: `/health` queries the database and would use up Neon's free compute hours.

### Telegram alerts (optional)

Create a bot with [BotFather](https://t.me/BotFather). On the API project set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_NAME` (without `@`) and `TELEGRAM_WEBHOOK_SECRET` (any long random string of letters and digits). Add `TELEGRAM_BOT_TOKEN` as a repository secret too. Then register the webhook once:

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d url=https://YOUR-API.vercel.app/v1/telegram/webhook \
  -d secret_token="$TELEGRAM_WEBHOOK_SECRET"
```

### Keeping it running

GitHub turns scheduled workflows off after 60 days with no repository activity. If the "last checked" date on the home page stops moving, re-enable Ingest under Actions.

## Adding a company

Add its name, vendor (`greenhouse`, `lever` or `ashby`) and board identifier to `apps/worker/companies.json`. The identifier is the last part of the company's job board address.

Design decisions and their trade-offs are in [docs/DESIGN.md](docs/DESIGN.md).
