# 0003: Approved licence exceptions

Date: 2026-12-07
Status: accepted

## Context

The project is published under the PolyForm Noncommercial License 1.0.0, and its rule is to depend
only on permissive licences (MIT, Apache-2.0, BSD, ISC, OFL for fonts). Licence reviews of the
dependency tree found four packages outside that list. Each comes with a dependency we chose, and
none is imported by the code we ship: only the end-to-end tests import `axe-core` themselves. `sharp` (Apache-2.0) is a direct API dependency, and the libvips
binaries it loads arrive through it; the other three come with the web stack and its tests.

## Decision

The owner approves these four, because each is used unmodified: libvips is linked dynamically,
`lightningcss` only runs when the CSS is built, `caniuse-lite` is data, and `axe-core` only runs in
the web and end-to-end tests.

| Package                | Licence           | Pulled in by                                                |
| ---------------------- | ----------------- | ----------------------------------------------------------- |
| `lightningcss`         | MPL-2.0           | Tailwind CSS v4                                             |
| `@img/sharp-libvips-*` | LGPL-3.0-or-later | `sharp` (API runtime; optional in Next.js)                  |
| `caniuse-lite`         | CC-BY-4.0         | Next.js and browser tooling (data only)                     |
| `axe-core`             | MPL-2.0           | `vitest-axe` (web tests) and the end-to-end tests, dev only |

## Consequences

- These packages must stay unmodified. Patching or vendoring one of them needs a new decision.
- Any other copyleft or non-permissive licence still needs the owner's approval before it is added.
- "Dev only" means the package never ships. The devDependencies of `apps/api` and `apps/web` count
  as shipped, because esbuild and Next bundle whatever the code imports, so `axe-core` may reach
  them only through `vitest-axe`. The root and tooling devDependencies stay development-only.
  `pnpm licences:check` enforces this list and this rule in CI.
