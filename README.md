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

Do these in order. Each service has a free plan, and none of the steps needs code changes.

1. **Database ([Neon](https://console.neon.tech)).** Create a project with Postgres 16 or newer in AWS Singapore, the region `render.yaml` uses. Press Connect, keep connection pooling on and copy the whole string. It looks like `postgresql://user:pass@ep-name-pooler.region.aws.neon.tech/dbname?sslmode=require`.
2. **First ingest (GitHub).** In this repository go to Settings, Secrets and variables, Actions, and add `DATABASE_URL` with that string. Then open Actions, Ingest, Run workflow. It creates the schema and loads every board. The first run can take about 15 minutes because the runner is far from the database; if it is stopped, run it again and it carries on. The log ends with a line such as `{"added":7624,...,"failed":0}`.
3. **API ([Render](https://dashboard.render.com/blueprints)).** Choose New, Blueprint, pick this repository. Render reads `render.yaml`. Set `DATABASE_URL` to the same string. Leave `WEB_ORIGIN` and the Telegram values empty for now. When it is live, `https://YOUR-API.onrender.com/health` returns `{"ok":true}`.
4. **Frontend ([Vercel](https://vercel.com/new)).** Import the repository. Set Root Directory to `apps/web` and add the environment variable `API_URL` = `https://YOUR-API.onrender.com` (no trailing slash). Deploy.
5. **Connect the two.** On Render set `WEB_ORIGIN` to the Vercel production domain (under the project's Domains, such as `https://name.vercel.app`, and the address you share), exactly, with `https://` and no trailing slash. Without it, sign-in and saving return 403.
6. **Keep the API awake.** Add the `/ping` pinger described below, so a visitor does not wait a minute for the first page.
7. **Check.** Open the Vercel address. The first load can take a minute while the API wakes. Create an account, save a role, and see it under Tracker.

`API_URL` is read at build time, so redeploy on Vercel if you change it.

### The sleeping API

Render's free service stops after 15 idle minutes and takes about a minute to start again. To avoid that, have a free pinger such as [cron-job.org](https://cron-job.org) request `https://YOUR-API.onrender.com/ping` every 10 minutes.

Use `/ping`, not `/health`. `/health` queries the database, and a Neon database that never idles would use up its free compute hours before the month ends. Render's free instance hours cover only one service kept awake per workspace.

### Telegram alerts (optional)

Create a bot with [BotFather](https://t.me/BotFather). On Render set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_NAME` (without `@`) and `TELEGRAM_WEBHOOK_SECRET` (any long random string of letters and digits). Add `TELEGRAM_BOT_TOKEN` as a repository secret too. Then register the webhook once:

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d url=https://YOUR-API.onrender.com/v1/telegram/webhook \
  -d secret_token="$TELEGRAM_WEBHOOK_SECRET"
```

### Keeping it running

GitHub turns scheduled workflows off after 60 days with no repository activity. If the "last checked" date on the home page stops moving, re-enable Ingest under Actions.

## Adding a company

Add its name, vendor (`greenhouse`, `lever` or `ashby`) and board identifier to `apps/worker/companies.json`. The identifier is the last part of the company's job board address.

Design decisions and their trade-offs are in [docs/DESIGN.md](docs/DESIGN.md).
