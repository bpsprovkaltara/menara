import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole, StatusPegawai } from "@/generated/prisma/enums";
import { JenisRencana } from "@/generated/prisma/enums";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  resolveEnsurePeriodePerencanaanUseCase,
  resolveFindPeriodePerencanaanUseCase,
  resolveListPeriodePerencanaanUseCase,
} from "@/application/composition/periode-perencanaan";
import { resolveListRencanaPenugasanUseCase } from "@/application/composition/rencana-penugasan";
import { resolveSaranPromosiUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  TablePagination,
} from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/presentation/components/ui/data-table-card";
import { RencanaFilterBar } from "../rencana-filter-bar";
import { RencanaFormDrawer, type RencanaFormOptions } from "../rencana-form-drawer";
import { PeriodeTabs } from "../periode-tabs";
import { fmtRentangPeriode } from "../periode-format";
import {
  RencanaPegawaiTable,
  type RencanaBadge,
  type PengadaanRow,
  type SaranPromosiEntry,
} from "./rencana-pegawai-table";
import { FinalisasiPeriodeButton } from "./finalisasi-periode-button";

const PAGE_SIZE = 20;

const JENIS_RENCANA_VALUES = new Set<string>(Object.values(JenisRencana));

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function PeriodePerencanaanDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ periodeId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [session, { periodeId }, sp] = await Promise.all([
    requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA]),
    params,
    searchParams,
  ]);
  const canWrite =
    session.user.role === AppRole.SUPER_ADMIN || session.user.role === AppRole.ADMIN;

  const [scope, periodeResult, allPeriodes, ensureResult] = await Promise.all([
    resolveUnitScopeForSession(session),
    resolveFindPeriodePerencanaanUseCase().execute(periodeId),
    resolveListPeriodePerencanaanUseCase().execute().then(unwrap),
    resolveEnsurePeriodePerencanaanUseCase().execute().then(unwrap),
  ]);
  if (!periodeResult.ok) notFound();
  const periode = periodeResult.value;
  const periodeFinalized = periode.finalisasiPada !== null;
  const labelPeriode = `Tahun ${periode.tahun} Semester ${periode.semester}`;

  // Daftar seluruh periode + id periode aktif untuk tab switcher. `aktif`
  // diambil dari invariant Ensure (bukan dari `periode` yang sedang dilihat)
  // agar urutan tab stabil saat admin membuka detail final lama — aktif
  // tetap memimpin.
  const { active: periodeAktif } = ensureResult;
  const periodeTabs = allPeriodes.map((p) => ({
    id: p.id,
    tahun: p.tahun,
    semester: p.semester,
    finalisasiPada: p.finalisasiPada,
  }));
  const statusPeriode = periodeFinalized
    ? "final"
    : periode.id === periodeAktif.id
      ? "aktif"
      : "berikutnya";

  const search = pickStr(sp.search);
  const satkerIdFilter = pickStr(sp.satkerId) ?? null;
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);
  const jabatanFilter = pickStr(sp.jabatan) ?? null;
  const jenisRencanaRaw = pickStr(sp.jenisRencana);
  const jenisRencanaFilter =
    jenisRencanaRaw && JENIS_RENCANA_VALUES.has(jenisRencanaRaw)
      ? (jenisRencanaRaw as JenisRencana)
      : null;

  // Scope KEPALA kosong ([]) — hasil kosong eksplisit, jangan render tabel
  // kosong senyap.
  if (scope !== null && scope.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={labelPeriode} description="Rencana penugasan periode ini." />
        <Card className="p-6">
          <EmptyState
            illustration="empty"
            title="Anda belum ditetapkan sebagai kepala unit kerja mana pun"
            description="Hubungi Super Admin untuk menetapkan Anda sebagai kepala satuan kerja di halaman Unit Kerja."
            compact
          />
        </Card>
      </div>
    );
  }

  // Gabungkan scope KEPALA dengan pilihan satker di rail. Bila keduanya ada
  // dan tidak beririsan, hasil harus kosong eksplisit — bukan tanpa batas.
  const satkerIds =
    scope !== null
      ? satkerIdFilter
        ? scope.includes(satkerIdFilter)
          ? [satkerIdFilter]
          : []
        : scope
      : satkerIdFilter
        ? [satkerIdFilter]
        : undefined;

  const satkerUnits = await (scope !== null
    ? prisma.unitKerja.findMany({
      where: { id: { in: scope }, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    })
    : prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }));

  const satkerOptions = satkerUnits.map((s) => ({ id: s.id, nama: s.name }));

  // ponytail: satu halaman untuk seluruh rencana periode ini — skala BPS
  // Kaltara kecil, sama seperti ProyeksiPerencanaan. Di-fetch lebih dulu
  // (sebelum query pegawai) supaya filter Jenis Rencana bisa menyaring
  // pegawai yang ditampilkan.
  const { data: rencanaRows } = unwrap(
    await resolveListRencanaPenugasanUseCase().execute({
      periodeId,
      satkerIds,
      limit: 10_000,
    })
  );

  const formasiIds = [
    ...new Set(rencanaRows.map((r) => r.formasiJabatanId).filter((v): v is string => !!v)),
  ];
  const formasiRows = await prisma.formasiJabatan.findMany({
    where: { id: { in: formasiIds } },
    select: {
      id: true,
      jabatan: { select: { nama: true } },
      satker: { select: { name: true } },
    },
  });
  const formasiById = new Map(formasiRows.map((f) => [f.id, f]));

  const rencanaByPegawaiId = new Map<string, RencanaBadge[]>();
  const semuaPengadaanRows: PengadaanRow[] = [];
  for (const r of rencanaRows) {
    const formasi = r.formasiJabatanId ? formasiById.get(r.formasiJabatanId) : undefined;
    if (r.pegawaiId) {
      const list = rencanaByPegawaiId.get(r.pegawaiId) ?? [];
      list.push({
        id: r.id,
        jenis: r.jenis,
        formasiNama: formasi?.jabatan.nama ?? null,
        jumlah: r.jumlah,
        catatan: r.catatan,
        tanggalEfektif: r.tanggalEfektif,
        realisasiPada: r.realisasiPada,
      });
      rencanaByPegawaiId.set(r.pegawaiId, list);
    } else if (formasi) {
      semuaPengadaanRows.push({
        id: r.id,
        jumlah: r.jumlah,
        catatan: r.catatan,
        tanggalEfektif: r.tanggalEfektif,
        realisasiPada: r.realisasiPada,
        formasiJabatanId: formasi.id,
        formasiNama: formasi.jabatan.nama,
        satkerNama: formasi.satker.name,
      });
    }
  }

  // Filter Jenis Rencana menyaring baris pegawai lewat pegawaiId yang punya
  // rencana berjenis itu di periode ini. PEGAWAI_BARU tidak pernah melekat
  // ke pegawai — memilihnya otomatis mengosongkan baris pegawai (baris
  // pengadaan yang tampil, lihat gating pengadaanRows di bawah).
  const idsByJenis = jenisRencanaFilter
    ? new Set(
      rencanaRows
        .filter((r) => r.jenis === jenisRencanaFilter && r.pegawaiId)
        .map((r) => r.pegawaiId as string)
    )
    : null;

  const pegawaiWhere = {
    deletedAt: null,
    status: StatusPegawai.AKTIF,
    ...(satkerIds && { unitKerjaId: { in: satkerIds } }),
    ...(jabatanFilter && { jabatan: jabatanFilter }),
    ...(idsByJenis && { id: { in: [...idsByJenis] } }),
    ...(search && {
      OR: [
        { namaLengkap: { contains: search, mode: "insensitive" as const } },
        { nip: { contains: search, mode: "insensitive" as const } },
      ],
    }),
  };

  const [pegawaiRowsRaw, pegawaiTotal, jabatanRows] = await Promise.all([
    prisma.pegawai.findMany({
      where: pegawaiWhere,
      include: { unitKerja: { select: { name: true } } },
      orderBy: { namaLengkap: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.pegawai.count({ where: pegawaiWhere }),
    prisma.pegawai.findMany({
      where: {
        deletedAt: null,
        status: StatusPegawai.AKTIF,
        ...(scope !== null && { unitKerjaId: { in: scope } }),
      },
      distinct: ["jabatan"],
      select: { jabatan: true },
      orderBy: { jabatan: "asc" },
    }),
  ]);
  const pegawaiRows = pegawaiRowsRaw.map((p) => ({
    id: p.id,
    namaLengkap: p.namaLengkap,
    nip: p.nip,
    jabatan: p.jabatan,
    unitKerjaNama: p.unitKerja.name,
  }));
  const jabatanOptions = jabatanRows.map((r) => r.jabatan);

  // Baris pengadaan ditampilkan sebagai baris "semu" di atas baris pegawai —
  // hanya di halaman 1, tanpa pencarian aktif, tanpa filter Jabatan (tidak
  // relevan untuk baris tanpa pegawai), dan hanya bila filter Jenis Rencana
  // kosong atau memang Pegawai Baru — supaya tidak berulang di tiap halaman
  // atau nyasar di hasil pencarian/filter yang tidak relevan untuknya.
  const pengadaanRows =
    page === 1 &&
      !search &&
      !jabatanFilter &&
      (!jenisRencanaFilter || jenisRencanaFilter === JenisRencana.PEGAWAI_BARU)
      ? semuaPengadaanRows
      : [];

  let formOptions: RencanaFormOptions | null = null;
  if (canWrite) {
    const [pegawaiAktif, formasiAktif] = await Promise.all([
      prisma.pegawai.findMany({
        where: { deletedAt: null, status: StatusPegawai.AKTIF },
        select: { id: true, namaLengkap: true, nip: true },
        orderBy: { namaLengkap: "asc" },
      }),
      prisma.formasiJabatan.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          jabatan: { select: { nama: true } },
          satker: { select: { name: true } },
        },
        orderBy: { jabatan: { nama: "asc" } },
      }),
    ]);
    formOptions = {
      pegawai: pegawaiAktif.map((p) => ({ id: p.id, nama: p.namaLengkap, nip: p.nip })),
      formasi: formasiAktif.map((f) => ({
        id: f.id,
        nama: f.jabatan.nama,
        satker: f.satker.name,
      })),
    };
  }

  const saran = unwrap(
    await resolveSaranPromosiUseCase().execute({
      unitKerjaIds: scope ?? undefined,
      pegawaiIds: pegawaiRows.map((p) => p.id),
    })
  );
  const saranByPegawaiId = new Map<string, SaranPromosiEntry>(
    saran.map((s) => [
      s.pegawaiId,
      {
        jenjangSekarangNama: s.jenjangSekarangNama,
        jenjangTujuanNama: s.jenjangTujuanNama,
        formasiTujuanId: s.formasiTujuanId,
        periodeUsulanKp: s.periodeUsulanKp
          ? { id: s.periodeUsulanKp.id, nama: s.periodeUsulanKp.nama }
          : null,
      },
    ])
  );

  const basePath = `/perencanaan/rencana/${periodeId}`;
  const pageHref = (target: number) => {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (satkerIdFilter) qs.set("satkerId", satkerIdFilter);
    if (jabatanFilter) qs.set("jabatan", jabatanFilter);
    if (jenisRencanaFilter) qs.set("jenisRencana", jenisRencanaFilter);
    qs.set("page", String(target));
    return `${basePath}?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title="Rencana Penugasan"
          description={`${labelPeriode} · ${fmtRentangPeriode(periode.tanggalMulai, periode.tanggalSelesai)} · ${statusPeriode === "final"
              ? "sudah difinalisasi — rencana terkunci sebagai baseline periode berikutnya."
              : statusPeriode === "aktif"
                ? `${rencanaRows.length} rencana — cari pegawai dan buat rencana promosi, mutasi, atau keluar untuk periode ini.`
                : "periode berikutnya — buat rencana promosi, mutasi, pengadaan, atau keluar untuk persiapan."
            }`}
          action={
            <div className="flex items-center gap-2">
              {periodeFinalized ? (
                <span className="rounded-full bg-success/15 px-3 py-1.5 text-xs font-medium text-success">
                  Sudah difinalisasi
                </span>
              ) : (
                canWrite && (
                  <>
                    {formOptions && (
                      <RencanaFormDrawer
                        options={formOptions}
                        periodeId={periodeId}
                        tahunPeriode={periode.tahun}
                        title="Tambah Rencana Pengadaan"
                        description="Slot pegawai baru untuk formasi tertentu. Field bertanda * wajib."
                        initial={{ jenis: JenisRencana.PEGAWAI_BARU }}
                        trigger={
                          <Button size="sm" variant="outline">
                            + Tambah Pengadaan
                          </Button>
                        }
                      />
                    )}
                    <FinalisasiPeriodeButton
                      periodeId={periodeId}
                      labelPeriode={labelPeriode}
                    />
                  </>
                )
              )}
            </div>
          }
        />

        <RencanaFilterBar
          basePath={basePath}
          satkerOptions={satkerOptions}
          jabatanOptions={jabatanOptions}
          headerRight={
            <PeriodeTabs
              periodes={periodeTabs}
              periodeAktifId={periodeAktif.id}
              periodeTerpilihId={periode.id}
              basePath="/perencanaan/rencana"
            />
          }
        />
      </div>

      <DataTableCard
        footer={
          <TablePagination
            hideWhenSinglePage
            page={page}
            total={pegawaiTotal}
            pageSize={PAGE_SIZE}
            hrefForPage={pageHref}
          />
        }
      >
        <RencanaPegawaiTable
          pegawaiRows={pegawaiRows}
          rencanaByPegawaiId={rencanaByPegawaiId}
          saranByPegawaiId={saranByPegawaiId}
          pengadaanRows={pengadaanRows}
          formOptions={formOptions}
          periodeId={periodeId}
          tahunPeriode={periode.tahun}
          periodeFinalized={periodeFinalized}
          canWrite={canWrite}
        />
      </DataTableCard>
    </div>
  );
}
