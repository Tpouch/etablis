# 0003: Approved licence exceptions

Date: 2026-12-07
Status: accepted

## Context

The project is published under the PolyForm Noncommercial License 1.0.0, and its rule is to depend
only on permissive licences (MIT, Apache-2.0, BSD, ISC, OFL for fonts). A licence review of the
Wave 0 dependency tree found three transitive dependencies outside that list. None of them is
imported by our code directly; they come with the stack chosen in `INSTRUCTION.md`.

## Decision

The owner approves these three, because they are used unmodified and linked dynamically:

| Package                | Licence           | Pulled in by                               |
| ---------------------- | ----------------- | ------------------------------------------ |
| `lightningcss`         | MPL-2.0           | Tailwind CSS v4                            |
| `@img/sharp-libvips-*` | LGPL-3.0-or-later | `sharp` (API runtime; optional in Next.js) |
| `caniuse-lite`         | CC-BY-4.0         | Next.js and browser tooling (data only)    |
| `axe-core`             | MPL-2.0           | `vitest-axe` (web tests, dev only)         |

## Consequences

- These packages must stay unmodified. Patching or vendoring one of them needs a new decision.
- Any other copyleft or non-permissive licence still needs the owner's approval before it is added.
