import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { RekapSelisih } from "@/core/use-cases/abk/RekapSelisih";
import { ValidasiExisting } from "@/core/use-cases/abk/ValidasiExisting";

/** Warna badge selisih: positif = kekurangan, negatif = kelebihan. */
function selisihClass(selisih: number): string {
  if (selisih > 0) return "bg-red-100 text-red-700";
  if (selisih < 0) return "bg-amber-100 text-amber-700";
  return "bg-emerald-100 text-emerald-700";
}

function fmtSelisih(selisih: number): string {
  return selisih > 0 ? `+${selisih}` : String(selisih);
}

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

export default async function PerencanaanPage() {
  const [rekap, validasi] = await Promise.all([
    new RekapSelisih(prisma).execute(),
    new ValidasiExisting(prisma).execute(),
  ]);

  // Pivot baris (satker × tahun) → matriks: satker sebagai baris, tahun sebagai kolom.
  const satkerMap = new Map<
    string,
    { id: string; nama: string; kode: string | null }
  >();
  for (const b of rekap.baris) {
    if (!satkerMap.has(b.satkerId)) {
      satkerMap.set(b.satkerId, {
        id: b.satkerId,
        nama: b.satkerNama,
        kode: b.satkerKode,
      });
    }
  }
  const satkers = [...satkerMap.values()].sort((a, b) =>
    (a.kode ?? "").localeCompare(b.kode ?? "")
  );
  const sel = (satkerId: string, tahun: number) =>
    rekap.baris.find((b) => b.satkerId === satkerId && b.tahun === tahun);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Perencanaan Kebutuhan (ABK)
          </h1>
          <p className="text-gray-500 mt-1">
            Kebutuhan vs ketersediaan pegawai per satuan kerja, berbasis
            Analisis Beban Kerja (Kepka 182 Tahun 2024).
          </p>
        </div>
        <Link
          href="/perencanaan/formasi"
          className="text-sm px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 whitespace-nowrap"
        >
          Daftar Formasi →
        </Link>
      </div>

      {rekap.baris.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
          <p className="text-gray-600 font-medium">Belum ada data ABK.</p>
          <p className="text-sm text-gray-400 mt-1">
            Tambahkan jabatan lewat{" "}
            <code className="text-gray-500">POST /api/v1/formasi-jabatan</code>{" "}
            lalu tetapkan angka tahunan lewat{" "}
            <code className="text-gray-500">POST /api/v1/kebutuhan-pegawai</code>
            .
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Total Kebutuhan" value={rekap.total.kebutuhan} />
            <StatCard label="Total Existing" value={rekap.total.existing} />
            <StatCard
              label="Total Selisih"
              value={rekap.total.selisih}
              hint={
                rekap.total.selisih > 0
                  ? "Kekurangan pegawai"
                  : rekap.total.selisih < 0
                    ? "Kelebihan pegawai"
                    : "Seimbang"
              }
            />
          </div>

          <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
            <div className="px-5 py-3 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-700">
                Matriks Selisih per Satuan Kerja
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Tiap sel: selisih (kebutuhan − existing). Positif = kekurangan.
              </p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-left text-gray-500">
                  <th className="px-4 py-2.5 font-medium">Satuan Kerja</th>
                  {rekap.tahunTersedia.map((t) => (
                    <th key={t} className="px-4 py-2.5 font-medium text-center">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {satkers.map((s) => (
                  <tr key={s.id} className="border-t border-gray-100">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-gray-800">{s.nama}</div>
                      {s.kode && (
                        <div className="text-xs text-gray-400">{s.kode}</div>
                      )}
                    </td>
                    {rekap.tahunTersedia.map((t) => {
                      const cell = sel(s.id, t);
                      if (!cell) {
                        return (
                          <td
                            key={t}
                            className="px-4 py-2.5 text-center text-gray-300"
                          >
                            –
                          </td>
                        );
                      }
                      return (
                        <td key={t} className="px-4 py-2.5 text-center">
                          <span
                            className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${selisihClass(
                              cell.selisih
                            )}`}
                          >
                            {fmtSelisih(cell.selisih)}
                          </span>
                          <div className="text-xs text-gray-400 mt-1">
                            {cell.kebutuhan} / {cell.existing}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-1">
              Validasi Existing
              {validasi.tahun != null && (
                <span className="text-gray-400 font-normal">
                  {" "}
                  — tahun {validasi.tahun}
                </span>
              )}
            </h2>
            <p className="text-xs text-gray-400 mb-4">
              Membandingkan angka <em>existing</em> dengan jumlah penugasan
              jabatan yang masih aktif.
            </p>
            {validasi.cocok ? (
              <p className="text-sm text-emerald-700">
                Semua angka existing cocok dengan penugasan aktif.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th className="py-2 font-medium">Jabatan</th>
                    <th className="py-2 font-medium">Satuan Kerja</th>
                    <th className="py-2 font-medium text-center">Tercatat</th>
                    <th className="py-2 font-medium text-center">
                      Penugasan Aktif
                    </th>
                    <th className="py-2 font-medium text-center">Selisih</th>
                  </tr>
                </thead>
                <tbody>
                  {validasi.ketidaksesuaian.map((k) => (
                    <tr
                      key={k.formasiJabatanId}
                      className="border-t border-gray-100"
                    >
                      <td className="py-2 text-gray-800">{k.namaJabatan}</td>
                      <td className="py-2 text-gray-600">{k.satkerNama}</td>
                      <td className="py-2 text-center text-gray-600">
                        {k.existingTercatat}
                      </td>
                      <td className="py-2 text-center text-gray-600">
                        {k.penugasanAktif}
                      </td>
                      <td className="py-2 text-center font-medium text-red-600">
                        {fmtSelisih(k.selisih)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
