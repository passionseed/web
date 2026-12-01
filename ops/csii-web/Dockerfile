# CSII staging and PR preview image. The operator installs this file; a PR
# cannot change it. Production builds on Vercel never read it.
#
# One stage, built as the `node` user, so the runtime needs no
# `COPY --from=build /app` (BuildKit spent ~2.5 min hashing and copying
# node_modules for it) and no chown. Two BuildKit cache mounts outlive builds:
# the pnpm store (a lockfile change reinstalls from disk, not the network) and
# Turbopack's persistent build cache (a warm build recompiles only what changed).
FROM node:22-bookworm-slim
RUN npm install --global --no-fund --no-audit pnpm@10.25.0 \
    && install -d -o node -g node /app
WORKDIR /app
USER node

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=passionseed-csii-pnpm-store,target=/home/node/.pnpm-store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /home/node/.pnpm-store

COPY --chown=node:node . .
ARG SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$SITE_URL \
    NEXT_PUBLIC_SUPABASE_URL=https://placeholder.invalid \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key \
    NEXT_TELEMETRY_DISABLED=1 \
    CIRCLE_NODE_TOTAL=7
# sharing=private: concurrent builds each get their own copy of the cache, so
# staging and previews never write to the same Turbopack database at once.
# If a build fails with the cache, it runs once more from an empty cache, so a
# damaged cache cannot break every later build.
RUN --mount=type=cache,id=passionseed-csii-turbopack,target=/app/.next/cache/turbopack,uid=1000,gid=1000,sharing=private \
    pnpm build || { echo "Retrying without the Turbopack cache"; \
        find .next/cache/turbopack -mindepth 1 -delete && pnpm build; }

ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
CMD ["node", "node_modules/next/dist/bin/next", "start"]
