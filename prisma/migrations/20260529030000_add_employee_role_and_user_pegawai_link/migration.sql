-- AlterEnum
ALTER TYPE "AdminRole" ADD VALUE 'EMPLOYEE';

-- AlterTable
ALTER TABLE "users" ADD COLUMN "pegawai_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_pegawai_id_key" ON "users"("pegawai_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
