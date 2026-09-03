import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Award,
  Briefcase,
  CalendarClock,
  GraduationCap,
  History,
  IdCard,
  KeyRound,
  User,
} from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { APP_ROLE_LABELS, canManageRole, canWrite } from "@/shared/lib/roles";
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
  Alert,
  AlertDescription,
  Button,
  StatusBadge,
} from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/presentation/components/ui/section-card";
import { StatCard } from "@/presentation/components/ui/stat-card";
import { DetailHero } from "@/presentation/components/ui/detail-hero";
import { resolveHeroTheme } from "@/presentation/components/ui/detail-hero-theme";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import { TablePagination } from "@bpsprovkaltara/design-system";
import { FormField } from "@/presentation/components/forms/FormField";
import { Checkbox, TextInput } from "@/presentation/components/forms/inputs";
import { PegawaiDetailActions } from "../pegawai-detail-actions";
import { HapusPegawai } from "./hapus-pegawai";
import { RiwayatTimPanel } from "./riwayat-tim-panel";
import {
  createPegawaiAccountAction,
  togglePegawaiAccountStatusAction,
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
  akunWarning,
}: {
  pegawaiId: string;
  defaultName: string;
  defaultEmail: string;
  account: AccountInfo;
  actorRole: AppRole;
  akunWarning?: string;
}) {
  const visibleRoles = ROLE_OPTIONS.filter((role) => canManageRole(actorRole, role));
  const ownedRoles = new Set(account?.roles.map((row) => row.role) ?? [AppRole.PEGAWAI]);

  return (
    <div id="akses-akun" className="scroll-mt-24">
    <SectionCard title="Akses Akun" icon={<KeyRound />}>
      {akunWarning && (
        <Alert variant="warning" className="mb-4">
          <AlertDescription>{akunWarning}</AlertDescription>
        </Alert>
      )}
      {account ? (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4">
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

          <form action={togglePegawaiAccountStatusAction}>
            <input type="hidden" name="pegawaiId" value={pegawaiId} />
            <input type="hidden" name="userId" value={account.id} />
            <input
              type="hidden"
              name="isActive"
              value={account.isActive ? "false" : "true"}
            />
            <Button type="submit">
              {account.isActive ? "Nonaktifkan Akun" : "Aktifkan Akun"}
            </Button>
          </form>

          <form action={updatePegawaiAccountRolesAction} className="space-y-3">
            <input type="hidden" name="pegawaiId" value={pegawaiId} />
            <input type="hidden" name="userId" value={account.id} />
            <FormField label="Role">
              <div className="flex flex-wrap gap-3">
                {visibleRoles.map((role) => (
                  <Checkbox
                    key={role}
                    name="roles"
                    value={role}
                    label={APP_ROLE_LABELS[role]}
                    defaultChecked={ownedRoles.has(role)}
                  />
                ))}
              </div>
            </FormField>
            <Button type="submit">Simpan Role</Button>
          </form>
        </div>
      ) : (
        <form
          action={createPegawaiAccountAction}
          className="grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="pegawaiId" value={pegawaiId} />
          <FormField label="Nama Akun" required>
            <TextInput name="name" defaultValue={defaultName} required />
          </FormField>
          <FormField label="Email Login" required>
            <TextInput
              name="email"
              type="email"
              defaultValue={defaultEmail}
              required
            />
          </FormField>
          <FormField label="Password Awal" hint="Minimal 8 karakter" required>
            <TextInput name="password" type="password" minLength={8} required />
          </FormField>
          <FormField label="Role">
            <div className="flex flex-wrap gap-3">
              {visibleRoles.map((role) => (
                <Checkbox
                  key={role}
                  name="roles"
                  value={role}
                  label={APP_ROLE_LABELS[role]}
                  defaultChecked={role === AppRole.PEGAWAI}
                />
              ))}
            </div>
          </FormField>
          <div className="sm:col-span-2">
            <Button type="submit">Buat Akun</Button>
          </div>
        </form>
      )}
    </SectionCard>
    </div>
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
  const akunWarning =
    typeof sp.akunWarning === "string" ? sp.akunWarning : undefined;
  const session = await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);
  const writable = canWrite(session.user.role);

  const [p, riwayatJabatan, totalRiwayatJabatan, keanggotaanAktif] =
    await Promise.all([
      prisma.pegawai.findFirst({
        where: { id, deletedAt: null },
        include: {
          unitKerja: { select: { name: true } },
          jenjangJabatan: { select: { nama: true } },
          atasan: { select: { id: true, namaLengkap: true } },
          userAkun: {
            where: { deletedAt: null },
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
      prisma.keanggotaanTim.findMany({
        where: { pegawaiId: id, tglSelesai: null },
        orderBy: { tglMulai: "desc" },
        include: {
          tim: { select: { nama: true } },
          unitKerja: { select: { name: true } },
          jabatanPenugasan: { select: { nama: true } },
        },
      }),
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
    <div className="space-y-6">
      <SetBreadcrumbLabel label={p.namaLengkap} />
      <DetailHero
        title={p.namaLengkap}
        subtitle={p.jabatan}
        theme={resolveHeroTheme(p.jabatan, p.jenisJabatan, p.jenjangJabatan?.nama)}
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
        actions={writable ? <PegawaiDetailActions pegawaiId={id} /> : undefined}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Masa Kerja"
          value={formatDurasi(masaKerja)}
          helper={`TMT CPNS ${fmtDate(p.tmtCpns)}`}
          icon={<CalendarClock />}
        />
        <StatCard
          title="Golongan"
          value={p.golongan || "-"}
          helper={`TMT Golongan ${fmtDate(p.tmtGolongan)}`}
          icon={<Award />}
        />
        <StatCard
          title="Usia"
          value={usia != null ? `${usia} tahun` : "-"}
          helper={
            p.tempatLahir || p.tanggalLahir
              ? `${p.tempatLahir ?? "-"}, ${fmtDate(p.tanggalLahir)}`
              : undefined
          }
          icon={<User />}
        />
        <StatCard
          title="Pendidikan"
          value={p.pendidikanTerakhir || "-"}
          helper={`Ijazah ${fmtDate(p.tglIjazah)}`}
          icon={<GraduationCap />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Section title="Identitas" icon={<IdCard />}>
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
            <Field label="Agama" value={p.agama} />
            <Field label="Alamat Asal" value={p.alamatAsal} />
          </Section>

          <SectionCard title="Riwayat Jabatan" icon={<History />}>
            {riwayatJabatan.length === 0 ? (
              <p className="text-sm text-content-tertiary">
                Belum ada riwayat jabatan.
              </p>
            ) : (
              <>
                <ol className="relative space-y-6 border-s border-border-subtle ps-5">
                  {riwayatJabatan.map((r) => {
                    const aktif = r.tglSelesai == null;
                    return (
                      <li key={r.id} className="relative">
                        <span
                          className={`absolute -start-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-card ${
                            aktif ? "bg-brand-primary" : "bg-border"
                          }`}
                          aria-hidden
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-content-primary">
                            {r.jabatan}
                          </p>
                          {aktif && (
                            <StatusBadge variant="default">Sekarang</StatusBadge>
                          )}
                        </div>
                        <p className="text-sm text-content-secondary">
                          {r.unitKerja.name}
                        </p>
                        <p className="text-xs text-content-tertiary">
                          {fmtDate(r.tglMulai)} –{" "}
                          {r.tglSelesai ? fmtDate(r.tglSelesai) : "Sekarang"}
                        </p>
                      </li>
                    );
                  })}
                </ol>
                <TablePagination
                  hideWhenSinglePage
                  page={riwayatPage}
                  total={totalRiwayatJabatan}
                  pageSize={PAGE_SIZE}
                  hrefForPage={riwayatPageHref}
                />
              </>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Section title="Kepegawaian" icon={<Briefcase />}>
            <Field label="Satuan Kerja" value={p.unitKerja.name} />
            <Field label="Jabatan" value={p.jabatan} />
            <Field
              label="Jabatan Penugasan"
              value={
                <>
                  {keanggotaanAktif.length === 0 ? (
                    "—"
                  ) : (
                    <ul className="space-y-0.5">
                      {keanggotaanAktif.map((k) => (
                        <li key={k.id}>
                          {k.jabatanPenugasan.nama} · {k.tim.nama} · {k.unitKerja.name}
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.jabatanPenugasan ? (
                    <p className="mt-1 text-xs font-normal text-content-tertiary">
                      Data lama: {p.jabatanPenugasan}
                    </p>
                  ) : null}
                </>
              }
            />
            <Field
              label="Jenis Jabatan"
              value={JENIS_JABATAN_LABELS[p.jenisJabatan]}
            />
            <Field label="Jenjang" value={p.jenjangJabatan?.nama} />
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
            <Field
              label="Status Kepegawaian"
              value={
                p.statusKepegawaian
                  ? STATUS_KEPEGAWAIAN_LABELS[p.statusKepegawaian]
                  : null
              }
            />
            <Field label="TMT Jabatan" value={fmtDate(p.tmtJabatan)} />
          </Section>

          <AccountAccessPanel
            pegawaiId={id}
            defaultName={p.namaLengkap}
            defaultEmail={p.email}
            account={p.userAkun}
            actorRole={session.user.role}
            akunWarning={akunWarning}
          />
        </div>
      </div>

      <RiwayatTimPanel pegawaiId={id} />

      {/* Aksi merusak sengaja ditaruh paling bawah, bukan di hero sebelah
          Edit: pengguna melewati seluruh data pegawai dulu sebelum sampai ke
          sini, dan itu bagian dari memastikan pegawai yang benar. */}
      {writable && (
        <SectionCard
          className="border-destructive/30"
          title="Hapus pegawai dari sistem"
          action={
            <HapusPegawai pegawaiId={id} nama={p.namaLengkap} nip={p.nip} />
          }
        >
          <p className="max-w-prose text-sm text-content-secondary">
            Gunakan hanya bila pegawai ini benar-benar sudah tidak ada di
            lingkungan BPS Provinsi Kalimantan Utara. Pegawai akan hilang dari
            seluruh daftar aktif; data historis PAK, mutasi, dan penugasan tetap
            tersimpan. Untuk pensiun, pindah, atau cuti, ubah{" "}
            <strong className="font-medium text-content-primary">
              status kepegawaian
            </strong>{" "}
            lewat Edit — jangan hapus.
          </p>
        </SectionCard>
      )}
    </div>
  );
}
