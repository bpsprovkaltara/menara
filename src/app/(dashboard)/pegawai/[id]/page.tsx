import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { APP_ROLE_LABELS, canManageRole } from "@/shared/lib/roles";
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
import {
  createPegawaiAccountAction,
  updatePegawaiAccountRolesAction,
} from "./account-actions";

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

const ROLE_OPTIONS = [
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
  AppRole.PEGAWAI,
];

type AccountInfo = {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  activeRole: AppRole;
  roles: { role: AppRole }[];
} | null;

function AccountAccessPanel({
  pegawaiId,
  defaultName,
  defaultEmail,
  account,
  actorRole,
}: {
  pegawaiId: string;
  defaultName: string;
  defaultEmail: string;
  account: AccountInfo;
  actorRole: AppRole;
}) {
  const visibleRoles = ROLE_OPTIONS.filter((role) => canManageRole(actorRole, role));
  const ownedRoles = new Set(account?.roles.map((row) => row.role) ?? [AppRole.PEGAWAI]);

  return (
    <SectionCard title="Akses Akun">
      {account ? (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Field label="Nama Akun" value={account.name} />
            <Field label="Email Login" value={account.email} />
            <Field
              label="Status"
              value={account.isActive ? "Aktif" : "Nonaktif"}
            />
            <Field
              label="Profil Aktif"
              value={APP_ROLE_LABELS[account.activeRole]}
            />
          </dl>

          <form action={updatePegawaiAccountRolesAction} className="space-y-3">
            <input type="hidden" name="pegawaiId" value={pegawaiId} />
            <input type="hidden" name="userId" value={account.id} />
            <div className="flex flex-wrap gap-3">
              {visibleRoles.map((role) => (
                <label
                  key={role}
                  className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    name="roles"
                    value={role}
                    defaultChecked={ownedRoles.has(role)}
                    className="h-4 w-4"
                  />
                  {APP_ROLE_LABELS[role]}
                </label>
              ))}
            </div>
            <button
              type="submit"
              className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-brand-primary/90"
            >
              Simpan Role
            </button>
          </form>
        </div>
      ) : (
        <form action={createPegawaiAccountAction} className="grid gap-3 md:grid-cols-2">
          <input type="hidden" name="pegawaiId" value={pegawaiId} />
          <label className="space-y-1 text-sm">
            <span className="text-content-secondary">Nama Akun</span>
            <input
              name="name"
              defaultValue={defaultName}
              required
              className="h-10 w-full rounded-lg border border-border bg-surface-raised px-3"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-content-secondary">Email Login</span>
            <input
              name="email"
              type="email"
              defaultValue={defaultEmail}
              required
              className="h-10 w-full rounded-lg border border-border bg-surface-raised px-3"
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-content-secondary">Password Awal</span>
            <input
              name="password"
              type="password"
              minLength={8}
              required
              className="h-10 w-full rounded-lg border border-border bg-surface-raised px-3"
            />
          </label>
          <div className="space-y-1 text-sm">
            <span className="text-content-secondary">Role</span>
            <div className="flex flex-wrap gap-3">
              {visibleRoles.map((role) => (
                <label
                  key={role}
                  className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-raised px-3 py-2"
                >
                  <input
                    type="checkbox"
                    name="roles"
                    value={role}
                    defaultChecked={role === AppRole.PEGAWAI}
                    className="h-4 w-4"
                  />
                  {APP_ROLE_LABELS[role]}
                </label>
              ))}
            </div>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-brand-primary/90"
            >
              Buat Akun
            </button>
          </div>
        </form>
      )}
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
  const session = await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const canWrite =
    session?.user.role === AppRole.SUPER_ADMIN ||
    session?.user.role === AppRole.ADMIN;

  const [p, riwayatJabatan, totalRiwayatJabatan] = await Promise.all([
    prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: {
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
        atasan: { select: { id: true, namaLengkap: true } },
        userAkun: {
          select: {
            id: true,
            email: true,
            name: true,
            isActive: true,
            activeRole: true,
            roles: { select: { role: true } },
          },
        },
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

      <AccountAccessPanel
        pegawaiId={id}
        defaultName={p.namaLengkap}
        defaultEmail={p.email}
        account={p.userAkun}
        actorRole={session.user.role}
      />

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
