FROM oven/bun:1.4.4 AS builder
WORKDIR /app

COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

COPY . .
RUN bun run build

FROM oven/bun:1.4.4 AS runner
WORKDIR /app
ENV NODE_ENV=production
# All of it, so a database change can be run from the container with: bun run apply-migration-<number>.ts
COPY --from=builder /app /app

EXPOSE 3000

# Run as the image's unprivileged user
USER bun
# A new version takes over only once this passes
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD ["bun", "-e", "fetch('http://localhost:3000/api').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
# Do not run "drizzle-kit migrate" here: the live database's migration history is incomplete, so it would run old changes again.
CMD ["bun", "dist/index.js"]
