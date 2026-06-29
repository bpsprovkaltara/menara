import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { auth } from "@/infrastructure/auth";
import { AdminRole } from "@/generated/prisma/client";
import {
  JENIS_JABATAN_LABELS,
  JENIS_KELAMIN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
  STATUS_LABELS,
} from "@/shared/constants";
import { formatDurasi, hitungMasaKerja, hitungUsia } from "@/shared/utils/masa-kerja";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import {
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/components/ui/section-card";
import { DetailHero } from "@/components/ui/detail-hero";
import { ListPagination } from "@/components/ui/list-pagination";
import { PegawaiDetailActions } from "../pegawai-detail-actions";

const PAGE_SIZE = 10;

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
      <dt className="text-xs text-content-tertiary">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-content-primary">
        {value ?? "-"}
      </dd>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SectionCard title={title} icon={icon}>
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">{children}</dl>
    </SectionCard>
  );
}

export default async function PegawaiDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const riwayatPage = parsePageParam(sp.riwayatPage);
  const session = await auth();
  const canWrite =
    session?.user.role === AdminRole.SUPER_ADMIN ||
    session?.user.role === AdminRole.HR_ADMIN;

  const [p, riwayatJabatan, totalRiwayatJabatan] = await Promise.all([
    prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: {
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
        atasan: { select: { id: true, namaLengkap: true } },
      },
    }),
    prisma.riwayatJabatan.findMany({
      where: { pegawaiId: id },
      orderBy: { tglMulai: "desc" },
      include: { unitKerja: { select: { name: true } } },
      skip: getPageSkip(riwayatPage, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.riwayatJabatan.count({ where: { pegawaiId: id } }),
  ]);

  if (!p) notFound();

  const riwayatPageHref = (target: number) =>
    buildPageHref(
      `/pegawai/${id}`,
      { riwayatPage: String(riwayatPage) },
      "riwayatPage",
      target
    );

  const masaKerja = hitungMasaKerja(p.tmtCpns);
  const usia = hitungUsia(p.tanggalLahir);

  return (
    <div className="space-y-4">
      <DetailHero
        backHref="/pegawai"
        backLabel="Kembali ke daftar pegawai"
        title={p.namaLengkap}
        subtitle={p.jabatan}
        badges={
          <>
            <StatusBadge variant="default">{STATUS_LABELS[p.status]}</StatusBadge>
            {p.statusKepegawaian && (
              <StatusBadge variant="secondary">
                {STATUS_KEPEGAWAIAN_LABELS[p.statusKepegawaian]}
              </StatusBadge>
            )}
            <StatusBadge variant="outline">
              {JENIS_JABATAN_LABELS[p.jenisJabatan]}
            </StatusBadge>
          </>
        }
        actions={canWrite ? <PegawaiDetailActions pegawaiId={id} /> : undefined}
      />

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

      <SectionCard title="Riwayat Jabatan">
        {riwayatJabatan.length === 0 ? (
          <p className="text-sm text-content-tertiary">
            Belum ada riwayat jabatan.
          </p>
        ) : (
          <>
            <div className="-mx-6 overflow-x-auto">
              <Table className="table-polished">
                <TableHeader>
                  <TableRow>
                    <TableHead>Jabatan</TableHead>
                    <TableHead>Unit Kerja</TableHead>
                    <TableHead>Mulai</TableHead>
                    <TableHead>Selesai</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {riwayatJabatan.map((r) => (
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
            </div>
            <ListPagination
              page={riwayatPage}
              total={totalRiwayatJabatan}
              pageSize={PAGE_SIZE}
              hrefForPage={riwayatPageHref}
            />
          </>
        )}
      </SectionCard>
    </div>
  );
}
