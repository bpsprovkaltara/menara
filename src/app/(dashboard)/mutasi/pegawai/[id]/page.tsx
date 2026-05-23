import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { ModulPoin } from "@/generated/prisma/client";
import { ProfilPengembanganForm } from "./profil-form";
import {
  HitungMutasiForm,
  HitungTugasBelajarForm,
} from "./score-forms";
import {
  DeletePenilaianMutasiButton,
  DeletePenilaianTbButton,
} from "./score-actions";

export default async function MutasiPegawaiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [pegawai, mutasiList, tbList, parameter] = await Promise.all([
    prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: {
        profilPengembangan: true,
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
      },
    }),
    prisma.penilaianMutasi.findMany({
      where: { pegawaiId: id },
      orderBy: { periode: "desc" },
    }),
    prisma.penilaianTugasBelajar.findMany({
      where: { pegawaiId: id },
      orderBy: { periode: "desc" },
    }),
    prisma.parameterPoin.findMany({
      select: { modul: true, kriteria: true, label: true },
    }),
  ]);

  if (!pegawai) notFound();

  // Opsi dropdown profil diambil dari `parameter_poin` agar selalu sinkron
  // dengan tabel referensi yang dapat diubah admin.
  const labelsFor = (modul: ModulPoin, kriteria: string): string[] =>
    parameter
      .filter((p) => p.modul === modul && p.kriteria === kriteria && p.label)
      .map((p) => p.label!);

  const profil = pegawai.profilPengembangan;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/mutasi/pegawai"
          className="text-sm text-gray-500 hover:text-gray-800"
        >
          ← Daftar Pegawai (Mutasi)
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">
          {pegawai.namaLengkap}
        </h1>
        <div className="flex flex-wrap gap-2 mt-2 text-xs">
          <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
            {pegawai.unitKerja.name}
          </span>
          {pegawai.jenjangJabatan && (
            <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
              {pegawai.jenjangJabatan.nama}
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-1">
          Profil Pengembangan
        </h2>
        <p className="text-xs text-gray-400 mb-4">
          Masukan untuk skoring Mutasi dan Tugas Belajar. Penyimpanan ulang
          menimpa nilai sebelumnya.
        </p>
        <ProfilPengembanganForm
          pegawaiId={pegawai.id}
          defaults={{
            statusPasangan: profil?.statusPasangan ?? null,
            statusOrangTua: profil?.statusOrangTua ?? null,
            pengalamanKetuaTim: profil?.pengalamanKetuaTim ?? false,
            pengelolaAnggaran: profil?.pengelolaAnggaran ?? false,
            agenPerubahan: profil?.agenPerubahan ?? null,
            statusIst: profil?.statusIst ?? null,
            statusTbIb: profil?.statusTbIb ?? null,
          }}
          options={{
            pasangan: labelsFor(ModulPoin.MUTASI, "Pasangan"),
            orangTua: labelsFor(ModulPoin.MUTASI, "Orang Tua"),
            agenPerubahan: labelsFor(ModulPoin.TBIB, "CA/CC"),
            ist: labelsFor(ModulPoin.TBIB, "IST Propinsi/Kabupaten"),
          }}
        />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">
          Penilaian Mutasi
        </h2>
        <div className="mb-5">
          <HitungMutasiForm pegawaiId={pegawai.id} />
        </div>
        {mutasiList.length === 0 ? (
          <p className="text-sm text-gray-400">
            Belum ada penilaian mutasi.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2 font-medium">Periode</th>
                <th className="py-2 font-medium">Jenis</th>
                <th className="py-2 font-medium text-right">Total Poin</th>
                <th className="py-2 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {mutasiList.map((p) => (
                <tr key={p.id} className="border-t border-gray-100">
                  <td className="py-2 font-medium">{p.periode}</td>
                  <td className="py-2 text-gray-600">
                    {p.jenisMutasi ?? "-"}
                  </td>
                  <td className="py-2 text-right">
                    <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                      {p.totalPoin}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <DeletePenilaianMutasiButton id={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">
          Penilaian Tugas Belajar
        </h2>
        <div className="mb-5">
          <HitungTugasBelajarForm pegawaiId={pegawai.id} />
        </div>
        {tbList.length === 0 ? (
          <p className="text-sm text-gray-400">
            Belum ada penilaian tugas belajar.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2 font-medium">Periode</th>
                <th className="py-2 font-medium">Jenjang Tujuan</th>
                <th className="py-2 font-medium text-right">Total Poin</th>
                <th className="py-2 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {tbList.map((p) => (
                <tr key={p.id} className="border-t border-gray-100">
                  <td className="py-2 font-medium">{p.periode}</td>
                  <td className="py-2 text-gray-600">
                    {p.jenjangTujuan ?? "-"}
                  </td>
                  <td className="py-2 text-right">
                    <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                      {p.totalPoin}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <DeletePenilaianTbButton id={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
