import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  JENIS_JABATAN_LABELS,
  JENIS_KELAMIN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
  STATUS_LABELS,
} from "@/shared/constants";
import { formatDurasi, hitungMasaKerja, hitungUsia } from "@/shared/utils/masa-kerja";

function fmtDate(d: Date | null): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-800 mt-0.5">{value ?? "-"}</dd>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5">
      <h2 className="text-sm font-semibold text-gray-700 mb-4">{title}</h2>
      <dl className="grid grid-cols-2 md:grid-cols-3 gap-4">{children}</dl>
    </div>
  );
}

export default async function PegawaiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const p = await prisma.pegawai.findFirst({
    where: { id, deletedAt: null },
    include: {
      unitKerja: { select: { name: true } },
      jenjangJabatan: { select: { nama: true } },
      atasan: { select: { id: true, namaLengkap: true } },
      riwayatJabatan: {
        orderBy: { tglMulai: "desc" },
        include: { unitKerja: { select: { name: true } } },
      },
    },
  });

  if (!p) notFound();

  const masaKerja = hitungMasaKerja(p.tmtCpns);
  const usia = hitungUsia(p.tanggalLahir);

  return (
    <div className="space-y-4">
      <div>
        <Link
          href="/pegawai"
          className="text-sm text-gray-500 hover:text-gray-800"
        >
          ← Kembali ke daftar pegawai
        </Link>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h1 className="text-xl font-bold text-gray-900">{p.namaLengkap}</h1>
        <p className="text-gray-500 mt-0.5">{p.jabatan}</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
            {STATUS_LABELS[p.status]}
          </span>
          {p.statusKepegawaian && (
            <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
              {STATUS_KEPEGAWAIAN_LABELS[p.statusKepegawaian]}
            </span>
          )}
          <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
            {JENIS_JABATAN_LABELS[p.jenisJabatan]}
          </span>
        </div>
      </div>

      <Section title="Identitas">
        <Field label="NIP" value={p.nip} />
        <Field label="NIP BPS" value={p.nipBps} />
        <Field label="Username" value={p.username} />
        <Field label="Email" value={p.email} />
        <Field label="Nomor HP" value={p.nomorHp} />
        <Field
          label="Jenis Kelamin"
          value={p.jenisKelamin ? JENIS_KELAMIN_LABELS[p.jenisKelamin] : null}
        />
        <Field
          label="Tempat, Tanggal Lahir"
          value={
            p.tempatLahir || p.tanggalLahir
              ? `${p.tempatLahir ?? "-"}, ${fmtDate(p.tanggalLahir)}`
              : null
          }
        />
        <Field
          label="Usia"
          value={usia != null ? `${usia} tahun` : null}
        />
        <Field label="Agama" value={p.agama} />
        <Field label="Alamat Asal" value={p.alamatAsal} />
      </Section>

      <Section title="Kepegawaian">
        <Field label="Satuan Kerja" value={p.unitKerja.name} />
        <Field label="Jabatan" value={p.jabatan} />
        <Field label="Jabatan Penugasan" value={p.jabatanPenugasan} />
        <Field
          label="Jenis Jabatan"
          value={JENIS_JABATAN_LABELS[p.jenisJabatan]}
        />
        <Field label="Jenjang" value={p.jenjangJabatan?.nama} />
        <Field label="Golongan" value={p.golongan} />
        <Field label="Eselon" value={p.eselon} />
        <Field
          label="Atasan"
          value={
            p.atasan ? (
              <Link
                href={`/pegawai/${p.atasan.id}`}
                className="text-blue-700 hover:underline"
              >
                {p.atasan.namaLengkap}
              </Link>
            ) : null
          }
        />
      </Section>

      <Section title="Masa Kerja & Pendidikan">
        <Field
          label="Status Kepegawaian"
          value={
            p.statusKepegawaian
              ? STATUS_KEPEGAWAIAN_LABELS[p.statusKepegawaian]
              : null
          }
        />
        <Field label="TMT CPNS" value={fmtDate(p.tmtCpns)} />
        <Field label="Masa Kerja" value={formatDurasi(masaKerja)} />
        <Field label="TMT Golongan" value={fmtDate(p.tmtGolongan)} />
        <Field label="TMT Jabatan" value={fmtDate(p.tmtJabatan)} />
        <Field label="Pendidikan Terakhir" value={p.pendidikanTerakhir} />
        <Field label="Tanggal Ijazah" value={fmtDate(p.tglIjazah)} />
      </Section>

      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">
          Riwayat Jabatan
        </h2>
        {p.riwayatJabatan.length === 0 ? (
          <p className="text-sm text-gray-400">Belum ada riwayat jabatan.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-2 font-medium">Jabatan</th>
                <th className="py-2 font-medium">Unit Kerja</th>
                <th className="py-2 font-medium">Mulai</th>
                <th className="py-2 font-medium">Selesai</th>
              </tr>
            </thead>
            <tbody>
              {p.riwayatJabatan.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  <td className="py-2 text-gray-800">{r.jabatan}</td>
                  <td className="py-2 text-gray-600">{r.unitKerja.name}</td>
                  <td className="py-2 text-gray-600">{fmtDate(r.tglMulai)}</td>
                  <td className="py-2 text-gray-600">
                    {r.tglSelesai ? fmtDate(r.tglSelesai) : "Sekarang"}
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
