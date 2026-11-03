// Config prisma untuk container runner (di-COPY sebagai prisma.config.mjs).
// Tanpa import dotenv/defineConfig — runner tidak punya node_modules lokal;
// DATABASE_URL datang dari environment compose.
const config = {
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
};

export default config;
