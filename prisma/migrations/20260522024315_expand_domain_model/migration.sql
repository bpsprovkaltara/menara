-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'HR_ADMIN', 'HR_VIEWER');

-- CreateEnum
CREATE TYPE "OrganizationRole" AS ENUM ('PPK', 'ADMIN_HR', 'ATASAN', 'PEGAWAI', 'AUDITOR');

-- CreateEnum
CREATE TYPE "JenisJabatan" AS ENUM ('JPT', 'ADMINISTRATOR', 'PENGAWAS', 'PELAKSANA', 'FUNGSIONAL');

-- CreateEnum
CREATE TYPE "StatusPegawai" AS ENUM ('AKTIF', 'CUTI', 'PENSIUN', 'PINDAH', 'NON_AKTIF');

-- CreateEnum
CREATE TYPE "JenisDokumen" AS ENUM ('SK_PENGANGKATAN', 'SK_MUTASI', 'SK_PENSIUN', 'IJAZAH', 'SERTIFIKAT', 'KONTRAK', 'LAINNYA');

-- CreateEnum
CREATE TYPE "JenisKelamin" AS ENUM ('LK', 'PR');

-- CreateEnum
CREATE TYPE "StatusKepegawaian" AS ENUM ('PNS', 'CPNS', 'PPPK', 'PNS_TB');

-- CreateEnum
CREATE TYPE "KategoriJenjang" AS ENUM ('KETERAMPILAN', 'KEAHLIAN');

-- CreateEnum
CREATE TYPE "StatusPengisian" AS ENUM ('DEFINITIF', 'PENUGASAN', 'PLT');

-- CreateEnum
CREATE TYPE "JenisSatker" AS ENUM ('PROVINSI', 'KABUPATEN', 'KOTA');

-- CreateEnum
CREATE TYPE "ModulPoin" AS ENUM ('MUTASI', 'TBIB');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'HR_VIEWER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_kerja" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "parent_id" TEXT,
    "kepala_id" TEXT,
    "sort_order" DOUBLE PRECISION NOT NULL DEFAULT 65535,
    "kode_bps" TEXT,
    "kode_org" TEXT,
    "jenis_satker" "JenisSatker",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by_id" TEXT,

    CONSTRAINT "unit_kerja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "golongan" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "jabatan_normal" TEXT,
    "batas_bawah" DOUBLE PRECISION NOT NULL,
    "batas_atas" DOUBLE PRECISION NOT NULL,
    "nilai_dasar" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "golongan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jenjang_jabatan" (
    "id" TEXT NOT NULL,
    "kategori" "KategoriJenjang" NOT NULL,
    "nama" TEXT NOT NULL,
    "koefisien_tahunan" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jenjang_jabatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "predikat_skp" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "nilai_skp" DOUBLE PRECISION NOT NULL,
    "pengali" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "predikat_skp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ak_fungsional" (
    "id" TEXT NOT NULL,
    "kategori" TEXT NOT NULL,
    "jenjang" TEXT NOT NULL,
    "golongan" TEXT NOT NULL,
    "gabungan" TEXT NOT NULL,
    "batas_bawah" DOUBLE PRECISION NOT NULL,
    "batas_atas" DOUBLE PRECISION NOT NULL,
    "nilai_dasar" DOUBLE PRECISION NOT NULL,
    "nilai_batas_baru" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ak_fungsional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parameter_poin" (
    "id" TEXT NOT NULL,
    "modul" "ModulPoin" NOT NULL,
    "kriteria" TEXT NOT NULL,
    "label" TEXT,
    "nilai_min" DOUBLE PRECISION,
    "nilai_max" DOUBLE PRECISION,
    "poin" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parameter_poin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pegawai" (
    "id" TEXT NOT NULL,
    "kinara_user_id" TEXT,
    "unit_kerja_id" TEXT NOT NULL,
    "atasan_id" TEXT,
    "nip" TEXT NOT NULL,
    "nip_bps" TEXT,
    "nama_lengkap" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nomor_hp" TEXT,
    "username" TEXT,
    "jabatan" TEXT NOT NULL,
    "jabatan_penugasan" TEXT,
    "jenis_jabatan" "JenisJabatan" NOT NULL,
    "jenjang_jabatan_id" TEXT,
    "golongan" TEXT NOT NULL,
    "golongan_id" TEXT,
    "eselon" TEXT,
    "role" "OrganizationRole" NOT NULL DEFAULT 'PEGAWAI',
    "status" "StatusPegawai" NOT NULL DEFAULT 'AKTIF',
    "status_kepegawaian" "StatusKepegawaian",
    "tempat_lahir" TEXT,
    "tanggal_lahir" DATE,
    "jenis_kelamin" "JenisKelamin",
    "agama" TEXT,
    "alamat_asal" TEXT,
    "pendidikan_terakhir" TEXT,
    "tgl_ijazah" DATE,
    "tmt_cpns" DATE,
    "tmt_golongan" DATE,
    "tmt_jabatan" DATE,
    "tanggal_masuk" DATE NOT NULL,
    "foto" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profil_pengembangan" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "status_pasangan" TEXT,
    "status_orang_tua" TEXT,
    "pengalaman_ketua_tim" BOOLEAN NOT NULL DEFAULT false,
    "pengelola_anggaran" BOOLEAN NOT NULL DEFAULT false,
    "agen_perubahan" TEXT,
    "status_ist" TEXT,
    "status_tb_ib" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profil_pengembangan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "riwayat_jabatan" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "unit_kerja_id" TEXT NOT NULL,
    "jabatan" TEXT NOT NULL,
    "golongan" TEXT,
    "tgl_mulai" DATE NOT NULL,
    "tgl_selesai" DATE,
    "keterangan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "riwayat_jabatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dokumen_kepegawaian" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "uploaded_by_id" TEXT,
    "jenis" "JenisDokumen" NOT NULL,
    "nama" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "keterangan" TEXT,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "dokumen_kepegawaian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formasi_jabatan" (
    "id" TEXT NOT NULL,
    "satker_id" TEXT NOT NULL,
    "nama_jabatan" TEXT NOT NULL,
    "jenis_jabatan" "JenisJabatan" NOT NULL,
    "jenjang_jabatan_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "formasi_jabatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kebutuhan_pegawai" (
    "id" TEXT NOT NULL,
    "formasi_jabatan_id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "kebutuhan" INTEGER NOT NULL,
    "existing" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kebutuhan_pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kebutuhan_pegawai_detail" (
    "id" TEXT NOT NULL,
    "kebutuhan_pegawai_id" TEXT NOT NULL,
    "jenjang_jabatan_id" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kebutuhan_pegawai_detail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penugasan_jabatan" (
    "id" TEXT NOT NULL,
    "formasi_jabatan_id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "status_pengisian" "StatusPengisian" NOT NULL,
    "tgl_mulai" DATE,
    "tgl_selesai" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "penugasan_jabatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penetapan_pak" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "golongan_id" TEXT,
    "tanggal_pak" DATE NOT NULL,
    "nilai_pak_lama" DOUBLE PRECISION NOT NULL,
    "nilai_ak_integrasi" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bahan_dinilai" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "penetapan_pak_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skp_tahunan" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "tahun" INTEGER NOT NULL,
    "predikat_skp_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skp_tahunan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penilaian_mutasi" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "total_poin" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "jenis_mutasi" TEXT,
    "pengajuan_mutasi" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "penilaian_mutasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penilaian_tugas_belajar" (
    "id" TEXT NOT NULL,
    "pegawai_id" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "total_poin" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "jenjang_tujuan" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "penilaian_tugas_belajar_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_kode_bps_key" ON "unit_kerja"("kode_bps");

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_code_deleted_at_key" ON "unit_kerja"("code", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "golongan_kode_key" ON "golongan"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "jenjang_jabatan_nama_key" ON "jenjang_jabatan"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "predikat_skp_nama_key" ON "predikat_skp"("nama");

-- CreateIndex
CREATE UNIQUE INDEX "ak_fungsional_gabungan_key" ON "ak_fungsional"("gabungan");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_kinara_user_id_key" ON "pegawai"("kinara_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_nip_key" ON "pegawai"("nip");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_nip_bps_key" ON "pegawai"("nip_bps");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_email_key" ON "pegawai"("email");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_username_key" ON "pegawai"("username");

-- CreateIndex
CREATE INDEX "pegawai_unit_kerja_id_idx" ON "pegawai"("unit_kerja_id");

-- CreateIndex
CREATE INDEX "pegawai_status_idx" ON "pegawai"("status");

-- CreateIndex
CREATE INDEX "pegawai_jenis_jabatan_idx" ON "pegawai"("jenis_jabatan");

-- CreateIndex
CREATE UNIQUE INDEX "profil_pengembangan_pegawai_id_key" ON "profil_pengembangan"("pegawai_id");

-- CreateIndex
CREATE INDEX "formasi_jabatan_satker_id_idx" ON "formasi_jabatan"("satker_id");

-- CreateIndex
CREATE UNIQUE INDEX "kebutuhan_pegawai_formasi_jabatan_id_tahun_key" ON "kebutuhan_pegawai"("formasi_jabatan_id", "tahun");

-- CreateIndex
CREATE UNIQUE INDEX "kebutuhan_pegawai_detail_kebutuhan_pegawai_id_jenjang_jabat_key" ON "kebutuhan_pegawai_detail"("kebutuhan_pegawai_id", "jenjang_jabatan_id");

-- CreateIndex
CREATE INDEX "penugasan_jabatan_pegawai_id_idx" ON "penugasan_jabatan"("pegawai_id");

-- CreateIndex
CREATE INDEX "penugasan_jabatan_formasi_jabatan_id_idx" ON "penugasan_jabatan"("formasi_jabatan_id");

-- CreateIndex
CREATE INDEX "penetapan_pak_pegawai_id_idx" ON "penetapan_pak"("pegawai_id");

-- CreateIndex
CREATE UNIQUE INDEX "skp_tahunan_pegawai_id_tahun_key" ON "skp_tahunan"("pegawai_id", "tahun");

-- CreateIndex
CREATE UNIQUE INDEX "penilaian_mutasi_pegawai_id_periode_key" ON "penilaian_mutasi"("pegawai_id", "periode");

-- CreateIndex
CREATE UNIQUE INDEX "penilaian_tugas_belajar_pegawai_id_periode_key" ON "penilaian_tugas_belajar"("pegawai_id", "periode");

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "unit_kerja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_kepala_id_fkey" FOREIGN KEY ("kepala_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_kerja" ADD CONSTRAINT "unit_kerja_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_atasan_id_fkey" FOREIGN KEY ("atasan_id") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_golongan_id_fkey" FOREIGN KEY ("golongan_id") REFERENCES "golongan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_jenjang_jabatan_id_fkey" FOREIGN KEY ("jenjang_jabatan_id") REFERENCES "jenjang_jabatan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profil_pengembangan" ADD CONSTRAINT "profil_pengembangan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_jabatan" ADD CONSTRAINT "riwayat_jabatan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_jabatan" ADD CONSTRAINT "riwayat_jabatan_unit_kerja_id_fkey" FOREIGN KEY ("unit_kerja_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen_kepegawaian" ADD CONSTRAINT "dokumen_kepegawaian_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen_kepegawaian" ADD CONSTRAINT "dokumen_kepegawaian_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formasi_jabatan" ADD CONSTRAINT "formasi_jabatan_satker_id_fkey" FOREIGN KEY ("satker_id") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formasi_jabatan" ADD CONSTRAINT "formasi_jabatan_jenjang_jabatan_id_fkey" FOREIGN KEY ("jenjang_jabatan_id") REFERENCES "jenjang_jabatan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kebutuhan_pegawai" ADD CONSTRAINT "kebutuhan_pegawai_formasi_jabatan_id_fkey" FOREIGN KEY ("formasi_jabatan_id") REFERENCES "formasi_jabatan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kebutuhan_pegawai_detail" ADD CONSTRAINT "kebutuhan_pegawai_detail_kebutuhan_pegawai_id_fkey" FOREIGN KEY ("kebutuhan_pegawai_id") REFERENCES "kebutuhan_pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kebutuhan_pegawai_detail" ADD CONSTRAINT "kebutuhan_pegawai_detail_jenjang_jabatan_id_fkey" FOREIGN KEY ("jenjang_jabatan_id") REFERENCES "jenjang_jabatan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penugasan_jabatan" ADD CONSTRAINT "penugasan_jabatan_formasi_jabatan_id_fkey" FOREIGN KEY ("formasi_jabatan_id") REFERENCES "formasi_jabatan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penugasan_jabatan" ADD CONSTRAINT "penugasan_jabatan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penetapan_pak" ADD CONSTRAINT "penetapan_pak_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penetapan_pak" ADD CONSTRAINT "penetapan_pak_golongan_id_fkey" FOREIGN KEY ("golongan_id") REFERENCES "golongan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skp_tahunan" ADD CONSTRAINT "skp_tahunan_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skp_tahunan" ADD CONSTRAINT "skp_tahunan_predikat_skp_id_fkey" FOREIGN KEY ("predikat_skp_id") REFERENCES "predikat_skp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian_mutasi" ADD CONSTRAINT "penilaian_mutasi_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penilaian_tugas_belajar" ADD CONSTRAINT "penilaian_tugas_belajar_pegawai_id_fkey" FOREIGN KEY ("pegawai_id") REFERENCES "pegawai"("id") ON DELETE CASCADE ON UPDATE CASCADE;
