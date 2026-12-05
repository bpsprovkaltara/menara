# syntax=docker/dockerfile:1

# Semua stage memakai Bun; tidak ada Node di image.
FROM oven/bun:1.3.14-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run db:generate
# Seed referensi dibundel ke prisma/seed.mjs untuk bootstrap operator.
# Pengisian pegawai dan ABK memakai preview/apply di UI.
RUN bun run db:bundle-scripts
# DATABASE_URL dummy: prisma client eager-init saat next build collect page data;
# tidak ada koneksi nyata yang dibuka saat build.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" bun run build

FROM base AS runner
ENV NODE_ENV=production

# CLI dan engine Prisma dari lockfile; output standalone hanya memuat runtime aplikasi.
# First layer of the stage: it depends only on package.json and bun.lock, so it stays cached
# when source changes (copying it after the builder layers took ~3 min per CI run).
COPY --from=deps /app/node_modules /opt/prisma/node_modules

COPY --from=builder /app/public ./public
COPY --from=builder --chown=bun:bun /app/.next/standalone ./
COPY --from=builder --chown=bun:bun /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY prisma.config.docker.mjs ./prisma.config.mjs
COPY --from=builder /app/src/generated ./src/generated

COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:3001/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

USER bun

EXPOSE 3001
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["bun", "server.js"]
