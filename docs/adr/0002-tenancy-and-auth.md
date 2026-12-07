# 0002: Tenancy and authentication

Date: 2026-12-07
Status: accepted

## Context

Établi is multi-tenant: every business is an organization, and all businesses share one Postgres
database. A business must never read or change another business's data, and the demo makes this
concrete, because every visitor gets their own copy of the template businesses in that same
database. The browser only talks to the web origin, which rewrites `/api/*` to the API, so the API
can set first-party session cookies.

## Decision

- **Better Auth runs inside the Fastify API**, under `/api/auth` on the web origin, with the Drizzle
  adapter on the application database. There is no separate auth service and no third-party
  identity provider. Email and password is the only sign-in method.
- **Accounts and organizations are created on the server only.** Public sign-up is disabled, users
  cannot create organizations, and the organization fields Établi adds (`shortName`, `trade`,
  `city`, `isTemplate`, `demoInstanceId`) are server-owned (`input: false`). The seed and the demo
  instances write them directly.
- **The active organization comes from the session.** Better Auth's organization plugin stores it
  in `session.active_organization_id`, and switching goes through its own
  `POST /api/auth/organization/set-active`. On every workspace request a guard loads the
  membership of the signed-in user in that organization and exposes it as `request.org`. A session
  whose active organization is not one of the user's memberships is refused.
- **Every business table carries `organization_id`**, a foreign key to `organization` with
  `ON DELETE CASCADE`, and an index on `(organization_id, created_at desc)`. Every query on
  business data filters by `request.org.id`, including the updates and deletes. Deleting an
  organization removes all of its business rows, which is how a demo instance is destroyed.
- **A resource of another organization answers 404**, never 403, so the API does not reveal that
  an identifier exists elsewhere.
- **Every write must come from the web origin.** A request whose method is not GET, HEAD or
  OPTIONS is refused with 403 `bad_origin` unless its `Origin` header is exactly `PUBLIC_ORIGIN`.
  `SameSite=Lax` does not cover this: showcase sites live on subdomains, which are same-site, so
  their pages could otherwise post to the API with the owner's cookie. Two prefixes are exempt:
  `/api/public`, where the quote form posts from the showcase subdomains, and `/api/auth`, where
  Better Auth checks the origin itself. A server-side caller must send the header too: the web
  server relays the `Origin` of the visitor's request, refuses the write itself when that is not
  `PUBLIC_ORIGIN`, and never sets one of its own. It applies that rule to every write, the two
  exempt prefixes included: a showcase page posts to `/api/public` from the browser, not through
  the web server.
- **Files follow the same boundary.** Storage keys start with `orgs/<organizationId>/`, so a demo
  instance is wiped with one prefix delete, and only keys under `orgs/<id>/public/` are served
  without a session.

## Consequences

- Isolation is enforced in application code, not by the database. Each workspace route therefore
  gets an isolation test: organization A cannot read or change anything of organization B, and
  gets a 404.
- Session cookies stay first-party and same-origin in development and production, which keeps
  the cookie and CSRF settings simple.
- Postgres row-level security would add a second line of defence, at the cost of per-request
  connection settings. It is left out of V1 to keep the data access plain.
