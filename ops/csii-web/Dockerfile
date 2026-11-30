FROM node:22-bookworm-slim AS build
RUN corepack enable && corepack install --global pnpm@10.25.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$SITE_URL \
    NEXT_PUBLIC_SUPABASE_URL=https://placeholder.invalid \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key \
    NEXT_TELEMETRY_DISABLED=1 \
    CIRCLE_NODE_TOTAL=7
RUN pnpm build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app /app
USER node
CMD ["node", "node_modules/next/dist/bin/next", "start"]
