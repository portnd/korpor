# syntax=docker/dockerfile:1
FROM node:24.22.3-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.23.0

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build && rm -rf .next/cache

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

FROM node:24.22.3-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
# Security fixes released after the base image was built.
RUN apk upgrade --no-cache
# The app never installs anything, so the image carries no package manager.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn*
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY package.json next.config.ts ./
COPY db ./db
COPY scripts/migrate.ts ./scripts/migrate.ts
COPY src ./src
COPY docs/research ./docs/research
ARG KORPOR_VERSION=local
ENV KORPOR_VERSION=$KORPOR_VERSION
USER node
EXPOSE 3000
# Migrations are forward-only and take a lock, so running them on every start is safe.
CMD ["sh", "-c", "node scripts/migrate.ts && exec node node_modules/next/dist/bin/next start --port 3000"]
