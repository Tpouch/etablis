# Établi

Établi is a demo SaaS for tradespeople. Each business gets a generated showcase website on its own
subdomain, a guided quote request form, and a workspace to triage and track the requests it
receives.

It is a showcase project built by DevGoblin, not a commercial product: the businesses shown are
fictional, and every visitor gets an ephemeral demo instance that is deleted when they leave.

## Repository layout

| Path              | Content                                                     |
| ----------------- | ----------------------------------------------------------- |
| `apps/web`        | Next.js 16: product pages, showcase websites, workspace     |
| `apps/api`        | Fastify REST API under `/api`, with Better Auth and Drizzle |
| `packages/shared` | Zod contracts shared by both apps (`@etabli/shared/<file>`) |
| `infra`           | Docker Compose files for local services                     |
| `e2e`             | End-to-end journeys (Playwright)                            |
| `docs/adr`        | Architecture decision records                               |

## Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm 10 (`corepack enable` picks the version pinned in `package.json`)
- Docker with Compose v2

## Getting started

```sh
pnpm install
pnpm env:init
pnpm dev
```

There is a single `.env`, at the repository root, shared by Docker Compose, the web app and the API.
`pnpm env:init` creates it from `.env.example` and fills the secrets (database password, auth and
revalidation secrets) with random values. It never overwrites an existing `.env` and never prints
the secrets.

`pnpm dev` starts Postgres and Mailpit with Docker Compose, then the web app and the API:

| Service           | URL                                                   |
| ----------------- | ----------------------------------------------------- |
| Web               | http://localhost:3000                                 |
| API               | http://localhost:4000 (also `/api` on the web origin) |
| Showcase websites | `http://<slug>.localhost:3000`                        |
| Mailpit           | http://localhost:8025                                 |

The Compose project is named `etabli`, so several git worktrees share the same Postgres and Mailpit.
Stop them with `pnpm services:down`.

The API integration tests run against that Postgres, never against the `etabli` database: each run
creates its own databases (`etabli_test_<pid>_<random>_*`), migrated once and cloned for every
Vitest worker, and drops them at the end. A run also drops those left behind by runs that died. The API's OpenAPI documentation is served at
http://localhost:3000/api/docs.

The database schema lives in `apps/api/src/db/schema/`. After changing it, generate a migration
with `pnpm --filter @etabli/api db:generate`. The Better Auth tables (`auth.ts`) are generated from
the auth configuration with `pnpm --filter @etabli/api auth:generate`.

The end-to-end tests (`e2e/`) run in Chromium, on a wide screen and on a phone, against a production
build of the web app. Install the browser once with `pnpm exec playwright install chromium`, then run
`pnpm test:e2e`, or `pnpm test:e2e routing --project mobile` for a part of them. Each run starts its
own web app and API on ports 3300 and 4300 (`E2E_WEB_PORT` and `E2E_API_PORT` change them), so
`pnpm dev` may keep running. It empties and seeds a database (`etabli_e2e`) and a storage folder
(`var/e2e-storage`) of its own, and never touches the `etabli` database. It leaves in
`apps/web/.next` a build that calls port 4300: build again before `next start`.

## Commands

| Command                            | What it does                                                          |
| ---------------------------------- | --------------------------------------------------------------------- |
| `pnpm env:init`                    | Create the root `.env` with generated secrets                         |
| `pnpm dev`                         | Run local services, web and API                                       |
| `pnpm lint`                        | Check formatting (Prettier) and run ESLint                            |
| `pnpm format`                      | Format every file with Prettier                                       |
| `pnpm typecheck`                   | Type-check every package                                              |
| `pnpm test`                        | Run the unit and integration tests (Vitest, needs `pnpm services:up`) |
| `pnpm test:coverage`               | Same, with coverage reports in `*/coverage/`                          |
| `pnpm test:e2e`                    | Run the end-to-end tests (Playwright, needs `pnpm services:up`)       |
| `pnpm db:migrate` / `pnpm db:seed` | Apply migrations and load the demo data (once T06 lands)              |

## License

[PolyForm Noncommercial License 1.0.0](LICENSE.md): you may read, run and modify the code for
noncommercial purposes. Any commercial use requires the author's permission.
