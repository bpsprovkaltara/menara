import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { PenetapanPakForm } from "./penetapan-pak-form";
import { SkpTahunanForm } from "./skp-tahunan-form";
import {
  DeletePenetapanButton,
  DeleteSkpButton,
} from "./pak-actions";

function fmtDate(d: Date | null): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function PakPegawaiDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;

  const [pegawai, penetapan, skp, golongan, predikat, proyeksi] =
    await Promise.all([
      prisma.pegawai.findFirst({
        where: { id, deletedAt: null },
        include: {
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
          unitKerja: { select: { name: true } },
        },
      }),
      prisma.penetapanPak.findMany({
        where: { pegawaiId: id },
        include: { golongan: { select: { kode: true } } },
        orderBy: { tanggalPak: "desc" },
      }),
      prisma.skpTahunan.findMany({
        where: { pegawaiId: id },
        include: { predikatSkp: { select: { nama: true, pengali: true } } },
        orderBy: { tahun: "desc" },
      }),
      prisma.golongan.findMany({
        select: { id: true, kode: true },
        orderBy: { batasAtas: "asc" },
      }),
      prisma.predikatSkp.findMany({
        select: { id: true, nama: true },
        orderBy: { pengali: "desc" },
      }),
      new HitungProyeksiPAK(prisma).execute(id, tahun),
    ]);

  if (!pegawai) notFound();

  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pak/pegawai" className="text-sm text-gray-500 hover:text-gray-800">
          ← Daftar Pegawai (PAK)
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
          {pegawai.golonganRef && (
            <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
              Gol. {pegawai.golonganRef.kode}
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">
          Penetapan PAK
        </h2>
        {penetapan.length === 0 ? (
          <p className="text-sm text-gray-400 mb-4">
            Belum ada penetapan PAK.
          </p>
        ) : (
          <table className="w-full text-sm mb-5">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2 font-medium">Tanggal</th>
                <th className="py-2 font-medium">Gol. (PAK)</th>
                <th className="py-2 font-medium text-right">PAK Lama</th>
                <th className="py-2 font-medium text-right">AK Integrasi</th>
                <th className="py-2 font-medium text-right">PAK Awal</th>
                <th className="py-2 font-medium">Bahan</th>
                <th className="py-2 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {penetapan.map((p) => (
                <tr key={p.id} className="border-t border-gray-100">
                  <td className="py-2">{fmtDate(p.tanggalPak)}</td>
                  <td className="py-2 text-gray-600">
                    {p.golongan?.kode ?? "-"}
                  </td>
                  <td className="py-2 text-right text-gray-700">
                    {p.nilaiPakLama.toFixed(2)}
                  </td>
                  <td className="py-2 text-right text-gray-700">
                    {p.nilaiAkIntegrasi.toFixed(2)}
                  </td>
                  <td className="py-2 text-right font-medium text-gray-800">
                    {(p.nilaiPakLama + p.nilaiAkIntegrasi).toFixed(2)}
                  </td>
                  <td className="py-2 text-gray-500 text-xs">
                    {p.bahanDinilai ?? "-"}
                  </td>
                  <td className="py-2 text-right">
                    <DeletePenetapanButton penetapanId={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="border-t border-gray-100 pt-4">
          <h3 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">
            Tambah penetapan baru
          </h3>
          <PenetapanPakForm
            pegawaiId={pegawai.id}
            golonganOptions={golongan}
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">
          Predikat SKP Tahunan
        </h2>
        {skp.length === 0 ? (
          <p className="text-sm text-gray-400 mb-4">
            Belum ada predikat SKP.
          </p>
        ) : (
          <table className="w-full text-sm mb-5">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2 font-medium">Tahun</th>
                <th className="py-2 font-medium">Predikat</th>
                <th className="py-2 font-medium text-right">Pengali</th>
                <th className="py-2 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {skp.map((s) => (
                <tr key={s.id} className="border-t border-gray-100">
                  <td className="py-2 font-medium">{s.tahun}</td>
                  <td className="py-2 text-gray-700">{s.predikatSkp.nama}</td>
                  <td className="py-2 text-right text-gray-600">
                    {s.predikatSkp.pengali}
                  </td>
                  <td className="py-2 text-right">
                    <DeleteSkpButton skpId={s.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="border-t border-gray-100 pt-4">
          <h3 className="text-xs font-semibold text-gray-500 mb-3 uppercase tracking-wide">
            Set predikat (upsert per tahun)
          </h3>
          <SkpTahunanForm
            pegawaiId={pegawai.id}
            predikatOptions={predikat}
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700">
            Proyeksi Bulanan
          </h2>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-500 mr-1">Tahun:</span>
            {pilihanTahun.map((t) => (
              <Link
                key={t}
                href={`/pak/pegawai/${pegawai.id}?tahun=${t}`}
                className={`text-xs px-2 py-1 rounded border ${
                  t === tahun
                    ? "bg-blue-600 text-white border-blue-600"
                    : "border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {t}
              </Link>
            ))}
          </div>
        </div>

        {!proyeksi.lengkap ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-lg p-4 text-sm">
            <p className="font-medium mb-1">Proyeksi tidak dapat dihitung.</p>
            <ul className="list-disc ml-5 space-y-0.5 text-xs">
              {proyeksi.keterangan.map((k, i) => (
                <li key={i}>{k}</li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4 text-sm">
              <div>
                <p className="text-xs text-gray-500">AK 1 Tahun</p>
                <p className="font-medium text-gray-800">
                  {proyeksi.akSatuTahun?.toFixed(3)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">AK 1 Bulan</p>
                <p className="font-medium text-gray-800">
                  {proyeksi.akSatuBulan?.toFixed(3)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Batas Atas</p>
                <p className="font-medium text-gray-800">
                  {proyeksi.batasAtas?.toFixed(2) ?? "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Bulan Naik Pangkat</p>
                <p className="font-medium text-gray-800">
                  {proyeksi.bulanKenaikanPangkat
                    ? NAMA_BULAN[proyeksi.bulanKenaikanPangkat]
                    : "—"}
                </p>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="py-2 font-medium">Bulan</th>
                  <th className="py-2 font-medium text-right">Nilai PAK</th>
                </tr>
              </thead>
              <tbody>
                {proyeksi.proyeksi.map((b) => {
                  const naik = b.bulan === proyeksi.bulanKenaikanPangkat;
                  return (
                    <tr
                      key={b.bulan}
                      className={`border-t border-gray-100 ${
                        naik ? "bg-emerald-50" : ""
                      }`}
                    >
                      <td className="py-2">
                        {NAMA_BULAN[b.bulan]}
                        {naik && (
                          <span className="ml-2 text-xs bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded">
                            Naik pangkat
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right font-medium text-gray-800">
                        {b.nilaiPak.toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
