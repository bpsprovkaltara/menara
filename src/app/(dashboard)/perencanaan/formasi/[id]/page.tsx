import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  JENIS_JABATAN_LABELS,
  STATUS_PENGISIAN_LABELS,
} from "@/shared/constants";
import { FormasiEditForm } from "./formasi-edit-form";
import {
  DeleteFormasiButton,
  DeletePenugasanButton,
  TutupPenugasanButton,
} from "./inline-buttons";

function fmtDate(d: Date | null): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function FormasiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [formasi, satker, jenjang] = await Promise.all([
    prisma.formasiJabatan.findFirst({
      where: { id, deletedAt: null },
      include: {
        satker: { select: { name: true, kodeBps: true } },
        jenjangJabatan: { select: { nama: true } },
        kebutuhan: {
          include: {
            detail: { include: { jenjangJabatan: { select: { nama: true } } } },
          },
          orderBy: { tahun: "asc" },
        },
        penugasan: {
          include: {
            pegawai: { select: { id: true, namaLengkap: true, nip: true } },
          },
          orderBy: [{ tglSelesai: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
        },
      },
    }),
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

  if (!formasi) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/perencanaan/formasi"
          className="text-sm text-gray-500 hover:text-gray-800"
        >
          ← Daftar Formasi
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">
          {formasi.namaJabatan}
        </h1>
        <div className="flex flex-wrap gap-2 mt-2">
          <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
            {formasi.satker.name}
            {formasi.satker.kodeBps && ` (${formasi.satker.kodeBps})`}
          </span>
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
            {JENIS_JABATAN_LABELS[formasi.jenisJabatan]}
          </span>
          {formasi.jenjangJabatan && (
            <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
              {formasi.jenjangJabatan.nama}
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">
          Edit Informasi
        </h2>
        <FormasiEditForm
          formasiId={formasi.id}
          satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
          jenjangOptions={jenjang.map((j) => ({ id: j.id, nama: j.nama }))}
          defaults={{
            satkerId: formasi.satkerId,
            namaJabatan: formasi.namaJabatan,
            jenisJabatan: formasi.jenisJabatan,
            jenjangJabatanId: formasi.jenjangJabatanId,
          }}
        />
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-700">
              Kebutuhan per Tahun
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Selisih = kebutuhan − existing.
            </p>
          </div>
          <Link
            href={`/perencanaan/formasi/${formasi.id}/kebutuhan`}
            className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline"
          >
            <Plus className="w-4 h-4" />
            Set Kebutuhan
          </Link>
        </div>
        {formasi.kebutuhan.length === 0 ? (
          <p className="p-8 text-center text-gray-400 text-sm">
            Belum ada angka kebutuhan tahunan.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="px-4 py-2 font-medium">Tahun</th>
                <th className="px-4 py-2 font-medium text-right">Kebutuhan</th>
                <th className="px-4 py-2 font-medium text-right">Existing</th>
                <th className="px-4 py-2 font-medium text-right">Selisih</th>
                <th className="px-4 py-2 font-medium">Rincian Jenjang</th>
                <th className="px-4 py-2 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {formasi.kebutuhan.map((k) => {
                const selisih = k.kebutuhan - k.existing;
                return (
                  <tr key={k.id} className="border-t border-gray-100">
                    <td className="px-4 py-2 font-medium text-gray-800">
                      {k.tahun}
                    </td>
                    <td className="px-4 py-2 text-right text-gray-700">
                      {k.kebutuhan}
                    </td>
                    <td className="px-4 py-2 text-right text-gray-700">
                      {k.existing}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          selisih > 0
                            ? "bg-red-100 text-red-700"
                            : selisih < 0
                              ? "bg-amber-100 text-amber-700"
                              : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {selisih > 0 ? `+${selisih}` : selisih}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-gray-600">
                      {k.detail.length === 0 ? (
                        <span className="text-gray-400">—</span>
                      ) : (
                        <span className="text-xs">
                          {k.detail
                            .map(
                              (d) => `${d.jenjangJabatan.nama}: ${d.jumlah}`
                            )
                            .join(" · ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Link
                        href={`/perencanaan/formasi/${formasi.id}/kebutuhan?tahun=${k.tahun}`}
                        className="text-xs text-blue-700 hover:underline"
                      >
                        Ubah
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-gray-700">
              Penugasan Jabatan
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Pegawai yang menempati formasi ini.
            </p>
          </div>
          <Link
            href={`/perencanaan/formasi/${formasi.id}/penugasan`}
            className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline"
          >
            <Plus className="w-4 h-4" />
            Tambah Penugasan
          </Link>
        </div>
        {formasi.penugasan.length === 0 ? (
          <p className="p-8 text-center text-gray-400 text-sm">
            Belum ada penugasan.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="px-4 py-2 font-medium">Pegawai</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Mulai</th>
                <th className="px-4 py-2 font-medium">Selesai</th>
                <th className="px-4 py-2 font-medium text-right"></th>
              </tr>
            </thead>
            <tbody>
              {formasi.penugasan.map((p) => (
                <tr key={p.id} className="border-t border-gray-100">
                  <td className="px-4 py-2">
                    <Link
                      href={`/pegawai/${p.pegawai.id}`}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      {p.pegawai.namaLengkap}
                    </Link>
                    <div className="text-xs text-gray-400">{p.pegawai.nip}</div>
                  </td>
                  <td className="px-4 py-2 text-gray-700">
                    {STATUS_PENGISIAN_LABELS[p.statusPengisian]}
                  </td>
                  <td className="px-4 py-2 text-gray-600">
                    {fmtDate(p.tglMulai)}
                  </td>
                  <td className="px-4 py-2 text-gray-600">
                    {p.tglSelesai ? fmtDate(p.tglSelesai) : (
                      <span className="text-emerald-700 text-xs font-medium">
                        Aktif
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right space-x-3">
                    {!p.tglSelesai && (
                      <TutupPenugasanButton penugasanId={p.id} />
                    )}
                    <DeletePenugasanButton penugasanId={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white rounded-lg border border-red-200 p-5">
        <h2 className="text-sm font-semibold text-red-700 mb-2">
          Zona Berbahaya
        </h2>
        <p className="text-xs text-gray-500 mb-3">
          Menghapus formasi akan menonaktifkannya. Baris kebutuhan dan
          penugasan terkait juga ikut hilang dari laporan.
        </p>
        <DeleteFormasiButton formasiId={formasi.id} />
      </div>
    </div>
  );
}
