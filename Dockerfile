# syntax=docker/dockerfile:1

FROM node:22-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY --from=oven/bun:1.3.14-slim /usr/local/bin/bun /usr/local/bin/bun
# Hanya binary yang disalin; bunx (dipakai preinstall) adalah symlink ke bun.
RUN ln -s bun /usr/local/bin/bunx
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock .npmrc ./
# Token dari build secret bila ada; kalau tidak, dari build arg (Coolify
# "Standard build arguments"). ARG hanya ada di stage deps, yang tidak
# ikut ke image runner, jadi tidak tercatat di metadata image akhir.
ARG GITHUB_TOKEN
RUN --mount=type=secret,id=GITHUB_TOKEN \
  TOKEN="$(cat /run/secrets/GITHUB_TOKEN 2>/dev/null || true)"; \
  TOKEN="${TOKEN:-$GITHUB_TOKEN}"; \
  { test -n "$TOKEN" || { echo "GITHUB_TOKEN tidak ada: isi sebagai build secret atau build arg." >&2; exit 1; }; } \
  && echo "//npm.pkg.github.com/:_authToken=$TOKEN" >> .npmrc \
  && bun install --frozen-lockfile \
  && rm .npmrc

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN bun run db:generate
# Seed dan impor pegawai dibundel ke prisma/*.mjs; ikut ke runner lewat
# COPY prisma di bawah, dijalankan manual dari terminal container.
RUN bun run db:bundle-scripts
# DATABASE_URL dummy: prisma client eager-init saat next build collect page data;
# tidak ada koneksi nyata yang dibuka saat build.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" bun run build

# Build tetap di Node: `bun --bun next build` gagal prerender (useContext
# null). Server standalone dan CLI prisma berjalan di Bun.
FROM oven/bun:1.3.14-slim AS runner
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/public ./public
COPY --from=builder --chown=bun:bun /app/.next/standalone ./
COPY --from=builder --chown=bun:bun /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
# CLI prisma di-install utuh, bukan COPY dari node_modules builder
# (standalone tidak membawa @prisma/engines)
RUN mkdir /opt/prisma && cd /opt/prisma && bun add prisma@7.8.0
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
