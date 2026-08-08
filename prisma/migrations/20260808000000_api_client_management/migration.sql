-- Kolom nullable tanpa default: instan, tanpa rewrite tabel (Postgres 11+).
ALTER TABLE "api_clients"
  ADD COLUMN "description"   TEXT,
  ADD COLUMN "key_prefix"    TEXT,
  ADD COLUMN "expires_at"    TIMESTAMP(3),
  ADD COLUMN "revoked_at"    TIMESTAMP(3),
  ADD COLUMN "created_by_id" TEXT,
  ADD COLUMN "updated_at"    TIMESTAMP(3);

-- Baris lama (dibuat manual lewat SQL) tak punya prefix; tandai agar terlihat di UI.
UPDATE "api_clients" SET "key_prefix" = 'legacy' WHERE "key_prefix" IS NULL;
UPDATE "api_clients" SET "updated_at" = "created_at" WHERE "updated_at" IS NULL;

ALTER TABLE "api_clients"
  ALTER COLUMN "key_prefix" SET NOT NULL,
  ALTER COLUMN "updated_at" SET NOT NULL;

CREATE INDEX "api_clients_revoked_at_idx" ON "api_clients"("revoked_at");
