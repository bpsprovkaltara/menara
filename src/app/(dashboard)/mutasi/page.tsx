import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  RankingKelayakan,
  type RankingKelayakanResult,
} from "@/core/use-cases/kelayakan/RankingKelayakan";
import { ModulPoin } from "@/generated/prisma/client";
import { BulkRescoreButtons } from "./bulk-rescore-buttons";

function RankingTable({
  judul,
  keterangan,
  hasil,
}: {
  judul: string;
  keterangan: string;
  hasil: RankingKelayakanResult;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
      <div className="px-5 py-3 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-700">{judul}</h2>
        <p className="text-xs text-gray-400 mt-0.5">{keterangan}</p>
      </div>
      {hasil.baris.length === 0 ? (
        <div className="p-8 text-center text-gray-400">
          Belum ada penilaian untuk periode ini.
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-gray-500">
              <th className="px-4 py-2.5 font-medium w-12">#</th>
              <th className="px-4 py-2.5 font-medium">Pegawai</th>
              <th className="px-4 py-2.5 font-medium">Unit Kerja</th>
              <th className="px-4 py-2.5 font-medium">Keterangan</th>
              <th className="px-4 py-2.5 font-medium text-right">Total Poin</th>
            </tr>
          </thead>
          <tbody>
            {hasil.baris.map((b) => (
              <tr
                key={b.pegawaiId}
                className="border-t border-gray-100 hover:bg-gray-50"
              >
                <td className="px-4 py-2.5 text-gray-400 font-medium">
                  {b.rank}
                </td>
                <td className="px-4 py-2.5">
                  <Link
                    href={`/pegawai/${b.pegawaiId}`}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    {b.namaLengkap}
                  </Link>
                  <div className="text-xs text-gray-400">{b.jabatan}</div>
                </td>
                <td className="px-4 py-2.5 text-gray-600">{b.unitKerja}</td>
                <td className="px-4 py-2.5 text-gray-600">
                  {b.keterangan ?? "-"}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                    {b.totalPoin}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default async function MutasiPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;

  const [pm, ptb] = await Promise.all([
    prisma.penilaianMutasi.findMany({
      distinct: ["periode"],
      select: { periode: true },
    }),
    prisma.penilaianTugasBelajar.findMany({
      distinct: ["periode"],
      select: { periode: true },
    }),
  ]);
  const periodes = [
    ...new Set([...pm, ...ptb].map((x) => x.periode)),
  ].sort((a, b) => b.localeCompare(a));

  if (periodes.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Mutasi & Tugas Belajar
          </h1>
          <p className="text-gray-500 mt-1">
            Peringkat kelayakan mutasi dan tugas belajar berbasis Perban
            4/2022.
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
          <p className="text-gray-600 font-medium">Belum ada penilaian.</p>
          <p className="text-sm text-gray-400 mt-1">
            Isi profil pengembangan lewat{" "}
            <code className="text-gray-500">
              POST /api/v1/profil-pengembangan
            </code>{" "}
            lalu hitung skor lewat{" "}
            <code className="text-gray-500">POST /api/v1/penilaian-mutasi</code>{" "}
            atau{" "}
            <code className="text-gray-500">
              POST /api/v1/penilaian-tugas-belajar
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  const periode =
    typeof sp.periode === "string" && periodes.includes(sp.periode)
      ? sp.periode
      : periodes[0];

  const [rankMutasi, rankTb] = await Promise.all([
    new RankingKelayakan(prisma).execute(ModulPoin.MUTASI, periode),
    new RankingKelayakan(prisma).execute(ModulPoin.TBIB, periode),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Mutasi & Tugas Belajar
          </h1>
          <p className="text-gray-500 mt-1">
            Peringkat kelayakan mutasi dan tugas belajar berbasis Perban
            4/2022.
          </p>
        </div>
        <Link
          href="/mutasi/pegawai"
          className="text-sm px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 whitespace-nowrap"
        >
          Profil per Pegawai →
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-gray-500">Periode:</span>
        {periodes.map((p) => (
          <Link
            key={p}
            href={`/mutasi?periode=${encodeURIComponent(p)}`}
            className={`px-3 py-1.5 text-sm rounded-lg border ${
              p === periode
                ? "bg-blue-600 text-white border-blue-600"
                : "border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {p}
          </Link>
        ))}
      </div>

      <BulkRescoreButtons periode={periode} />

      <RankingTable
        judul={`Peringkat Kelayakan Mutasi — ${periode}`}
        keterangan="Skor dari masa kerja + situasi pasangan & orang tua."
        hasil={rankMutasi}
      />
      <RankingTable
        judul={`Peringkat Kelayakan Tugas Belajar — ${periode}`}
        keterangan="Skor dari pengalaman ketua tim, pengelola anggaran, agen perubahan & IST."
        hasil={rankTb}
      />
    </div>
  );
}
