# 0001: pnpm monorepo, contracts first, subpath exports

Date: 2026-12-07
Status: accepted

## Context

Établi has a Next.js web app and a Fastify API that must agree on every payload: the quote form is
validated with the same Zod schemas in the browser and in the API. The V1 is built by several agents
working in parallel, each in its own git worktree and branch, at most four at a time. Two agents
editing the same file in the same wave means merge conflicts, and the most exposed files are the
ones everything depends on: the database schema, the migrations, the route registry, and an
`index.ts` that re-exports every shared schema.

## Decision

- **One pnpm workspace** with `apps/web`, `apps/api` and `packages/shared`. Root scripts (`lint`,
  `typecheck`, `test`, `dev`) fan out to every package with `pnpm -r --parallel`. Tooling config
  (TypeScript base, ESLint flat config, Prettier) lives once at the root.
- **Contracts first.** Wave 0 freezes the monorepo, the full data model with all its migrations,
  the API skeleton with every module plugin registered, and every shared Zod contract. Later waves
  split by layer and module, so each task only touches its own folders.
- **Subpath exports, no barrel.** `packages/shared/package.json` declares
  `"exports": { "./*": "./src/*.ts" }`, and consumers import `@etabli/shared/<file>`. Adding or
  changing a contract touches one file, never a shared `index.ts`. The package ships TypeScript
  source: both apps compile it themselves, so there is no build step to keep in sync.
- **Shared local services.** `infra/docker-compose.dev.yml` uses the fixed project name `etabli`,
  so every worktree reuses the same Postgres and Mailpit instead of competing for their ports.

## Consequences

- Parallel tasks rarely conflict; the lockfile is the one shared file left, and it is resolved by
  rebasing and running `pnpm install`.
- A schema change after Wave 0 goes back to the coordinator, who adds a migration between waves.
- Importing `@etabli/shared/<file>` resolves to `.ts` source, so every consumer needs a TypeScript
  aware toolchain (Next.js, Vitest, `tsc`). The API build has to account for it when it emits
  JavaScript for production.
