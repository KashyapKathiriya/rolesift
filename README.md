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

1. **Database (Neon).** Create a project and copy the pooled connection string.
2. **API (Render).** New Blueprint from this repository. Set `DATABASE_URL` and `WEB_ORIGIN` (the frontend's address).
3. **Frontend (Vercel).** Import the repository with root directory `apps/web`. Set `API_URL` to the Render address.
4. **Ingestion (GitHub Actions).** Add `DATABASE_URL` as a repository secret, then run the Ingest workflow once by hand.
5. **Telegram, optional.** Create a bot with BotFather. Set the three `TELEGRAM_*` variables on Render and `TELEGRAM_BOT_TOKEN` as a repository secret, then register the webhook:

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d url=https://YOUR-API.onrender.com/v1/telegram/webhook \
  -d secret_token="$TELEGRAM_WEBHOOK_SECRET"
```

## Adding a company

Add its name, vendor (`greenhouse`, `lever` or `ashby`) and board identifier to `apps/worker/companies.json`. The identifier is the last part of the company's job board address.

Design decisions and their trade-offs are in [docs/DESIGN.md](docs/DESIGN.md).
