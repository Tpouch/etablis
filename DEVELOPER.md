# Developer guide

How Établi is built, and how to run, test and deploy it. For what it is and why it exists, read the
[README](README.md).

## Architecture

Établi is a pnpm monorepo in strict TypeScript.

| Path              | Content                                                     |
| ----------------- | ----------------------------------------------------------- |
| `apps/web`        | Next.js 16: product pages, showcase websites, workspace     |
| `apps/api`        | Fastify REST API under `/api`, with Better Auth and Drizzle |
| `packages/shared` | Zod contracts shared by both apps (`@etabli/shared/<file>`) |
| `infra`           | Docker Compose files, production runbook                    |
| `e2e`             | End-to-end journeys (Playwright)                            |
| `docs/adr`        | Architecture decision records                               |

- **One web app, three faces.** `apps/web/proxy.ts` reads the host: the root domain serves the
  product pages and the workspace (`/app`), and each `<slug>.<root domain>` serves the showcase
  website of a business.
- **The browser only talks to the web origin.** `/api/*` is forwarded to the API, which is never
  exposed itself.
- **Contracts first.** The Zod schemas of `packages/shared` validate the same data in the forms and
  in the API, and generate its OpenAPI documentation.
- **Tenancy.** Every query on business data is filtered by `organization_id`. A resource of another
  business answers 404, as if it did not exist.
- **Demo instances.** Each visitor gets a private copy of the template businesses. A sweeper deletes
  its rows and files 15 minutes after the visitor leaves, and 3 days after its creation at the
  latest. Emails stay in Mailpit, with the personal data masked.

| Layer          | Choice                                                           |
| -------------- | ---------------------------------------------------------------- |
| Web            | Next.js 16 (App Router), React 19, Tailwind CSS 4                |
| API            | Fastify 5, Zod 4, OpenAPI                                        |
| Data           | PostgreSQL 17, Drizzle ORM                                       |
| Authentication | Better Auth, with its organization plugin                        |
| Files          | Local disk behind a storage interface, images processed by sharp |
| Emails         | SMTP, received by Mailpit                                        |
| Tests          | Vitest, Playwright, axe-core, Lighthouse CI                      |
| Delivery       | GitHub Actions, SonarQube, Docker images on GHCR                 |

The main decisions, with their reasons, are in [`docs/adr`](docs/adr).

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
Stop them with `pnpm services:down`. The API documentation is at http://localhost:3000/api/docs.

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
| `pnpm db:migrate` / `pnpm db:seed` | Apply the migrations, and load the two template businesses            |

## Database

The schema lives in `apps/api/src/db/schema/`. After changing it, generate a migration with
`pnpm --filter @etabli/api db:generate`. The Better Auth tables (`auth.ts`) are generated from the
auth configuration with `pnpm --filter @etabli/api auth:generate`.

## Tests

**Unit and integration** (`pnpm test`). The API tests run against the local Postgres, never against
the `etabli` database: each run creates its own databases (`etabli_test_<pid>_<random>_*`), migrated
once and cloned for every Vitest worker, and drops them at the end. It also drops those left behind
by runs that died.

**End to end** (`pnpm test:e2e`). The journeys of `e2e/` run in Chromium, on a wide screen and on a phone, against a production
build of the web app. Install the browser once with `pnpm exec playwright install chromium`, then run
`pnpm test:e2e`, or `pnpm test:e2e routing --project mobile` for a part of them. Each run starts its
own web app and API on ports 3300 and 4300 (`E2E_WEB_PORT` and `E2E_API_PORT` change them), so
`pnpm dev` may keep running. It empties and seeds a database (`etabli_e2e`) and a storage folder
(`var/e2e-storage`) of its own, and never touches the `etabli` database. It leaves in
`apps/web/.next` a build that calls port 4300: build again before `next start`.

## Contributing

- Never commit to `main`: each task has its own branch, named `type/short-description`, and its own
  pull request.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org), and one commit holds
  one change.
- `pnpm lint`, `pnpm typecheck` and `pnpm test` pass before a pull request opens.

Every pull request runs these checks:

| Check                 | What it verifies                                                                   |
| --------------------- | ---------------------------------------------------------------------------------- |
| Lint, typecheck, test | Formatting, ESLint, types, dependency licences, unit and integration tests, builds |
| End-to-end journeys   | The journeys of a visitor, on a wide screen and on a phone                         |
| Images                | The production images build, start and answer with the production stack            |
| Lighthouse            | At least 90 in performance and 95 in accessibility                                 |
| SonarQube             | No new issue, and at most 3% of duplicated code                                    |
| GitGuardian           | No secret in the code                                                              |

Only add dependencies under permissive licences (MIT, Apache-2.0, BSD, ISC). The approved exceptions
are in [ADR 0003](docs/adr/0003-approved-licence-exceptions.md).

### Releases

The title of a pull request merged into `main` decides the release: `release(patch): ...`,
`release(minor): ...` or `release(major): ...` tags the next version and publishes its notes. With
any other title, nothing is released. A title changed after the merge has no effect.

## Deployment

Each merge to `main` publishes the `web` and `api` images on GHCR once the checks pass. The
production stack is `infra/docker-compose.prod.yml`, for Coolify or Portainer, behind Nginx Proxy
Manager. Wait for the images before redeploying: the stack pulls them, it does not build the code.

[`infra/RUNBOOK.md`](infra/RUNBOOK.md) covers the whole setup: DNS, certificates, settings, proxy,
monitoring, backups, updates and rollbacks.
