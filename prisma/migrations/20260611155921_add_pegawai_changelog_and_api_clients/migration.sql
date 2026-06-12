-- CreateEnum
CREATE TYPE "ChangeAction" AS ENUM ('UPSERT', 'DELETE');

-- CreateTable
CREATE TABLE "pegawai_change_log" (
    "id" BIGSERIAL NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "nip" TEXT NOT NULL,
    "action" "ChangeAction" NOT NULL,
    "payload" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pegawai_change_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_clients" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key_hash" TEXT NOT NULL,
    "scopes" TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_clients_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pegawai_change_log_pegawai_id_idx" ON "pegawai_change_log"("pegawai_id");

-- CreateIndex
CREATE UNIQUE INDEX "api_clients_name_key" ON "api_clients"("name");

-- CreateIndex
CREATE UNIQUE INDEX "api_clients_key_hash_key" ON "api_clients"("key_hash");
