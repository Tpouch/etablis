# CLAUDE.md

Établi is a demo SaaS for tradespeople: each business gets a generated showcase website and a workspace to receive, triage and track quote requests.
It is a showcase project for DevGoblin (Thibault Pouch), not a real commercial product: code and infrastructure quality matter as much as features.
All specifications (scope, stack, architecture, data model) live in `INSTRUCTION.md`. Read it before starting any task.

## Workflow

- Never commit to `main`. Every task happens on its own branch, named `type/short-description` (e.g. `feat/quote-request-form`, `fix/demo-reset`).
- When you dispatch agents in parallel, each agent works in its own `git worktree` on its own branch. Two agents never touch the same worktree.
- Commits follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`), small and focused.
- One task = one PR. The PR description states what changes, why, and how to test it.
- A task is not done until lint, typecheck and tests pass locally.

## Coding principles

- **KISS**: the simplest solution that meets the need. No abstractions "just in case".
- **SOLID**: one responsibility per module, component or function; depend on interfaces when it makes code testable, not by principle.
- **Don't reinvent the wheel**: if a maintained library or a framework feature already does the job, use it. Before writing a utility, check that it does not already exist in the project, the stack, or a well-established library.
- Strict TypeScript everywhere. No `any` without a justifying comment.
- Data validation goes through the Zod schemas in `packages/shared`, shared by the frontend and the API.
- Every database query is scoped by organization (`organization_id`). No data may ever leak from one business to another.
- Check the up-to-date documentation of a library before using it; the stack moves fast (e.g. Next.js 16 uses `proxy.ts`, no longer `middleware.ts`).

## Review of every PR

Before marking a PR as ready, dispatch a review agent **with no prior context on the project**: it receives only the PR diff, its description and `INSTRUCTION.md`, not the conversation history.
It looks for: bugs, security issues (especially isolation between organizations), needless complexity, duplication, reimplementation of something that already exists, missing tests, inconsistencies with `INSTRUCTION.md`.
Fix what is justified, and list in the PR any remarks deliberately not applied, with the reason.

## Commands

- `pnpm install`: install dependencies
- `pnpm dev`: run the whole monorepo locally (web, api, database, Mailpit via Docker Compose)
- `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm test:e2e`
- `pnpm db:migrate` / `pnpm db:seed`: migrations and demo data

## License

The project is under the PolyForm Noncommercial License 1.0.0 (`LICENSE.md`). Only add dependencies whose licenses are compatible with it (MIT, Apache-2.0, BSD, ISC and similar permissive licenses are fine; ask before adding anything copyleft such as GPL or AGPL).
Approved exceptions are listed in `docs/adr/0003-approved-licence-exceptions.md`; any other copyleft dependency still needs approval.
