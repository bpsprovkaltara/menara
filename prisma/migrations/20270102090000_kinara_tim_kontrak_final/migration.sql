-- AlterTable
ALTER TABLE "kinara_tim_keanggotaan" ADD COLUMN     "diperbarui_di_sumber" TIMESTAMP(3),
ADD COLUMN     "kipapp_tim_id" TEXT,
ADD COLUMN     "periode_mulai" DATE,
ADD COLUMN     "periode_selesai" DATE,
ADD COLUMN     "status_diubah_pada" TIMESTAMP(3);

