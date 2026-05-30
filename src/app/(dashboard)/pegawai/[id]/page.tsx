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
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";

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
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{value ?? "-"}</dd>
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
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">{children}</dl>
      </CardContent>
    </Card>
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
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Kembali ke daftar pegawai
        </Link>
      </div>

      <Card>
        <CardContent className="pt-6">
          <h1 className="text-xl font-bold text-foreground">{p.namaLengkap}</h1>
          <p className="mt-0.5 text-muted-foreground">{p.jabatan}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge variant="default">{STATUS_LABELS[p.status]}</StatusBadge>
            {p.statusKepegawaian && (
              <StatusBadge variant="secondary">
                {STATUS_KEPEGAWAIAN_LABELS[p.statusKepegawaian]}
              </StatusBadge>
            )}
            <StatusBadge variant="outline">
              {JENIS_JABATAN_LABELS[p.jenisJabatan]}
            </StatusBadge>
          </div>
        </CardContent>
      </Card>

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
        <Field label="Usia" value={usia != null ? `${usia} tahun` : null} />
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
                className="text-primary hover:underline"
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

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Riwayat Jabatan</CardTitle>
        </CardHeader>
        <CardContent>
          {p.riwayatJabatan.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada riwayat jabatan.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jabatan</TableHead>
                  <TableHead>Unit Kerja</TableHead>
                  <TableHead>Mulai</TableHead>
                  <TableHead>Selesai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.riwayatJabatan.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.jabatan}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.unitKerja.name}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(r.tglMulai)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.tglSelesai ? fmtDate(r.tglSelesai) : "Sekarang"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
