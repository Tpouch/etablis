# syntax=docker/dockerfile:1
# API image. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t etabli-api .
# On start it applies the pending migrations, creates the template businesses if they are
# missing, then serves the API on port 4000.
# Uploaded files live in /data/storage: mount a volume there.
# `node dist/seed/run.js` resets the template businesses; build.mjs puts their photos
# in dist/seed/photos, so they ship with the bundle.

# Base images are pinned by the digest of their multi-arch index, named in a comment
# above each FROM (infra/RUNBOOK.md, section 9, says how to update them).
# node:24-alpine
FROM node@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54 AS base
ENV PNPM_HOME=/pnpm COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
# Manifests first, so the dependency layers are reused while only the code changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @etabli/api...
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @etabli/api build

# The production dependencies, at the exact versions of the lockfile. The bundle
# inlines @etabli/shared, so its workspace link is dropped.
FROM base AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @etabli/api \
    && rm -r apps/api/node_modules/@etabli

# node:24-alpine
FROM node@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54
ENV NODE_ENV=production PORT=4000 STORAGE_DIR=/data/storage
WORKDIR /app/apps/api

# Root-owned and read-only for the runtime user, except the storage directory.
# The pnpm layout is kept: apps/api/node_modules links into /app/node_modules/.pnpm.
COPY --from=prod-deps /repo/node_modules /app/node_modules
COPY --from=prod-deps /repo/apps/api/node_modules ./node_modules
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/drizzle ./drizzle
RUN mkdir -p /data/storage && chown node:node /data/storage

USER node
EXPOSE 4000
# The first start also writes the template businesses and their photos.
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["sh", "-c", "node dist/db/migrate-cli.js && node dist/seed/run.js --if-missing && exec node dist/server.js"]
