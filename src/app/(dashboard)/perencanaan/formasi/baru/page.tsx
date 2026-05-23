import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { FormasiCreateForm } from "./formasi-create-form";

export default async function FormasiBaruPage() {
  const [satker, jenjang] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
    prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/perencanaan/formasi"
          className="text-sm text-gray-500 hover:text-gray-800"
        >
          ← Daftar Formasi
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">
          Tambah Formasi Jabatan
        </h1>
        <p className="text-gray-500 mt-1">
          Definisikan jabatan baru pada satu satuan kerja. Angka kebutuhan
          tahunan dan penugasan pegawai diisi setelah formasi tersimpan.
        </p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <FormasiCreateForm
          satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
          jenjangOptions={jenjang.map((j) => ({ id: j.id, nama: j.nama }))}
        />
      </div>
    </div>
  );
}
