-- CreateEnum
CREATE TYPE "AppRole" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'KEPALA', 'PEGAWAI');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "active_role" "AppRole";

-- CreateTable
CREATE TABLE "user_roles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "AppRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_roles_user_id_role_key" UNIQUE ("user_id", "role")
);

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill the primary legacy role each user had before multi-role support.
INSERT INTO "user_roles" ("id", "user_id", "role")
SELECT
    md5(random()::TEXT || clock_timestamp()::TEXT),
    "id",
    CASE "role"
        WHEN 'SUPER_ADMIN' THEN 'SUPER_ADMIN'::"AppRole"
        WHEN 'HR_ADMIN' THEN 'ADMIN'::"AppRole"
        WHEN 'HR_VIEWER' THEN 'KEPALA'::"AppRole"
        WHEN 'EMPLOYEE' THEN 'PEGAWAI'::"AppRole"
        ELSE 'PEGAWAI'::"AppRole"
    END
FROM "users"
WHERE "deleted_at" IS NULL
ON CONFLICT ("user_id", "role") DO NOTHING;

-- Any account linked to a pegawai can always switch to the employee profile.
INSERT INTO "user_roles" ("id", "user_id", "role")
SELECT md5(random()::TEXT || clock_timestamp()::TEXT), "id", 'PEGAWAI'::"AppRole"
FROM "users"
WHERE "deleted_at" IS NULL AND "pegawai_id" IS NOT NULL
ON CONFLICT ("user_id", "role") DO NOTHING;

UPDATE "users"
SET "active_role" = CASE "role"
    WHEN 'SUPER_ADMIN' THEN 'SUPER_ADMIN'::"AppRole"
    WHEN 'HR_ADMIN' THEN 'ADMIN'::"AppRole"
    WHEN 'HR_VIEWER' THEN 'KEPALA'::"AppRole"
    WHEN 'EMPLOYEE' THEN 'PEGAWAI'::"AppRole"
    ELSE 'PEGAWAI'::"AppRole"
END
WHERE "active_role" IS NULL;

ALTER TABLE "users" ALTER COLUMN "active_role" SET NOT NULL;
ALTER TABLE "users" ALTER COLUMN "active_role" SET DEFAULT 'PEGAWAI';
