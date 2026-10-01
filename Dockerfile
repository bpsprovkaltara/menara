# syntax=docker/dockerfile:1

FROM node:22-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
# Token dari build secret bila ada; kalau tidak, dari build arg (Coolify
# "Standard build arguments"). ARG hanya ada di stage deps, yang tidak
# ikut ke image runner, jadi tidak tercatat di metadata image akhir.
ARG GITHUB_TOKEN
RUN --mount=type=secret,id=GITHUB_TOKEN \
  TOKEN="$(cat /run/secrets/GITHUB_TOKEN 2>/dev/null || true)"; \
  TOKEN="${TOKEN:-$GITHUB_TOKEN}"; \
  { test -n "$TOKEN" || { echo "GITHUB_TOKEN tidak ada: isi sebagai build secret atau build arg." >&2; exit 1; }; } \
  && pnpm config set //npm.pkg.github.com/:_authToken "$TOKEN" \
  && pnpm install --frozen-lockfile \
  && pnpm config delete //npm.pkg.github.com/:_authToken

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm prisma generate
# Seed dan impor pegawai dibundel ke prisma/*.mjs; ikut ke runner lewat
# COPY prisma di bawah, dijalankan manual dari terminal container.
RUN pnpm db:bundle-scripts
# DATABASE_URL dummy: prisma client eager-init saat next build collect page data;
# tidak ada koneksi nyata yang dibuka saat build.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" pnpm build

FROM base AS runner
ENV NODE_ENV=production
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
# CLI prisma di-install utuh (bukan COPY dari node_modules pnpm — symlink ke
# .pnpm putus di stage runner dan @prisma/engines hilang)
RUN npm install -g prisma@7.8.0
COPY prisma.config.docker.mjs ./prisma.config.mjs
COPY --from=builder /app/src/generated ./src/generated

COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

USER nextjs

EXPOSE 3001
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]
