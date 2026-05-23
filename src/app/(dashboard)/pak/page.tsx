import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { NAMA_BULAN } from "@/shared/utils/pak";

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
      {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}

export default async function PakPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;

  const hasil = await new DaftarKenaikanPangkat(prisma).execute(tahun);
  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Proyeksi Angka Kredit (PAK)
          </h1>
          <p className="text-gray-500 mt-1">
            Proyeksi PAK bulanan dan perkiraan bulan kenaikan pangkat pejabat
            fungsional.
          </p>
        </div>
        <Link
          href="/pak/pegawai"
          className="text-sm px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 whitespace-nowrap"
        >
          Data per Pegawai →
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500">Tahun proyeksi:</span>
        {pilihanTahun.map((t) => (
          <Link
            key={t}
            href={`/pak?tahun=${t}`}
            className={`px-3 py-1.5 text-sm rounded-lg border ${
              t === tahun
                ? "bg-blue-600 text-white border-blue-600"
                : "border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {t}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="Diproyeksikan Naik Pangkat"
          value={hasil.baris.length}
          hint={`tahun ${tahun}`}
        />
        <StatCard
          label="Pegawai Dapat Diproyeksikan"
          value={hasil.totalDiproyeksikan}
          hint="data jangkar lengkap"
        />
        <StatCard
          label="Data Belum Lengkap"
          value={hasil.totalDataTidakLengkap}
          hint="penetapan PAK / SKP / jenjang"
        />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <div className="px-5 py-3 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">
            Daftar Proyeksi Kenaikan Pangkat — {tahun}
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Pegawai yang proyeksi PAK-nya mencapai batas atas golongan dalam
            tahun berjalan.
          </p>
        </div>

        {hasil.totalDiproyeksikan === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-600 font-medium">
              Belum ada data PAK yang dapat diproyeksikan.
            </p>
            <p className="text-sm text-gray-400 mt-1">
              Tambahkan penetapan PAK lewat{" "}
              <code className="text-gray-500">POST /api/v1/penetapan-pak</code>{" "}
              dan predikat SKP lewat{" "}
              <code className="text-gray-500">POST /api/v1/skp-tahunan</code>.
            </p>
          </div>
        ) : hasil.baris.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            Tidak ada pegawai yang diproyeksikan naik pangkat pada {tahun}.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left text-gray-500">
                <th className="px-4 py-2.5 font-medium">Pegawai</th>
                <th className="px-4 py-2.5 font-medium">Jenjang</th>
                <th className="px-4 py-2.5 font-medium">Gol.</th>
                <th className="px-4 py-2.5 font-medium">Predikat SKP</th>
                <th className="px-4 py-2.5 font-medium text-right">PAK Awal</th>
                <th className="px-4 py-2.5 font-medium text-right">AK/Bulan</th>
                <th className="px-4 py-2.5 font-medium text-right">
                  Batas Atas
                </th>
                <th className="px-4 py-2.5 font-medium">Bulan Naik</th>
                <th className="px-4 py-2.5 font-medium text-right">
                  PAK Akhir
                </th>
              </tr>
            </thead>
            <tbody>
              {hasil.baris.map((b) => (
                <tr
                  key={b.pegawaiId}
                  className="border-t border-gray-100 hover:bg-gray-50"
                >
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/pegawai/${b.pegawaiId}`}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      {b.namaLengkap}
                    </Link>
                    <div className="text-xs text-gray-400">{b.nip}</div>
                  </td>
                  <td className="px-4 py-2.5 text-gray-700">
                    {b.jenjangNama ?? "-"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">
                    {b.golonganKode ?? "-"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">
                    {b.predikatSkp ?? "-"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-600">
                    {b.nilaiPakAwal.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-600">
                    {b.akSatuBulan.toFixed(3)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-600">
                    {b.batasAtas.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">
                      {NAMA_BULAN[b.bulanKenaikanPangkat]}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium text-gray-800">
                    {b.pakAkhirTahun.toFixed(2)}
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
