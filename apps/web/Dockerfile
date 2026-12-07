# syntax=docker/dockerfile:1
# Web image. Build from the repository root:
#   docker build -f apps/web/Dockerfile --build-arg API_INTERNAL_URL=http://api:4000 -t etabli-web .
# API_INTERNAL_URL is required: `next build` freezes the /api rewrite target into
# the build, so it cannot be changed when the container starts.

# Base images are pinned by the digest of their multi-arch index, named in a comment
# above each FROM (infra/RUNBOOK.md, section 9, says how to update them).
# node:24-alpine
FROM node@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54 AS build
ENV PNPM_HOME=/pnpm COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo

# Manifests first, so the dependency layer is reused while only the code changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @etabli/web...

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
ARG API_INTERNAL_URL
# next.config.ts fails the build when API_INTERNAL_URL is empty. `public/` is
# created when the app has none yet, so the COPY below always has a source.
RUN pnpm --filter @etabli/web build && mkdir -p apps/web/public

# node:24-alpine
FROM node@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# The standalone output keeps the monorepo layout: the server is apps/web/server.js.
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
# Next 16 writes at runtime only to .next/cache (fetch cache, optimized images) and
# .next/server/route-cache (pages it copies from the prerendered build output on first
# read, then regenerates). The build leaves both empty: the production compose file
# mounts a tmpfs on each, and these directories serve a plain `docker run`. They belong
# to the runtime user; the compiled server code stays root-owned.
RUN mkdir -p apps/web/.next/cache apps/web/.next/server/route-cache \
    && chown -R node:node apps/web/.next/cache apps/web/.next/server/route-cache

USER node
EXPOSE 3000
# Any HTTP answer below 500 means the server is up (an unknown host is a 404).
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/').then((r) => process.exit(r.status < 500 ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
