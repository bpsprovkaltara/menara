import { notFound } from "next/navigation";
import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole, StatusPegawai } from "@/generated/prisma/client";
import { prisma } from "@/infrastructure/database/prisma/client";
import { resolveFindPeriodePerencanaanUseCase } from "@/application/composition/periode-perencanaan";
import { resolveListRencanaPenugasanUseCase } from "@/application/composition/rencana-penugasan";
import { resolveSaranPromosiUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import {
  Card,
  EmptyState,
  PageHeader,
  TablePagination,
} from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/components/ui/data-table-card";
import {
  PetaJabatanSatkerRail,
  type SatkerRailOption,
} from "../../peta-jabatan/peta-jabatan-satker-rail";
import { RencanaFilterBar } from "../rencana-filter-bar";
import type { RencanaFormOptions } from "../rencana-form-drawer";
import { SaranPromosiPanel } from "../saran-promosi-panel";
import { RencanaPegawaiTable, type RencanaBadge } from "./rencana-pegawai-table";
import { RencanaPengadaanSection, type PengadaanRow } from "./rencana-pengadaan-section";
import { FinalisasiPeriodeButton } from "./finalisasi-periode-button";

const PAGE_SIZE = 20;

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
  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
    AppRole.KEPALA,
  ]);
  const canWrite =
    session.user.role === AppRole.SUPER_ADMIN || session.user.role === AppRole.ADMIN;
  const scope = await resolveUnitScopeForSession(session);

  const { periodeId } = await params;
  const periodeResult = await resolveFindPeriodePerencanaanUseCase().execute(periodeId);
  if (!periodeResult.ok) notFound();
  const periode = periodeResult.value;
  const periodeFinalized = periode.finalisasiPada !== null;
  const labelPeriode = `Tahun ${periode.tahun} Semester ${periode.semester}`;

  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerIdFilter = pickStr(sp.satkerId) ?? null;
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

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

  const satkerRailOptions: SatkerRailOption[] = [
    { id: null, nama: "Semua Satker", kode: null },
    ...satkerUnits.map((s) => ({ id: s.id, nama: s.name, kode: null })),
  ];

  const pegawaiWhere = {
    deletedAt: null,
    status: StatusPegawai.AKTIF,
    ...(satkerIds && { unitKerjaId: { in: satkerIds } }),
    ...(search && {
      OR: [
        { namaLengkap: { contains: search, mode: "insensitive" as const } },
        { nip: { contains: search, mode: "insensitive" as const } },
      ],
    }),
  };

  const [pegawaiRowsRaw, pegawaiTotal] = await Promise.all([
    prisma.pegawai.findMany({
      where: pegawaiWhere,
      include: { unitKerja: { select: { name: true } } },
      orderBy: { namaLengkap: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.pegawai.count({ where: pegawaiWhere }),
  ]);
  const pegawaiRows = pegawaiRowsRaw.map((p) => ({
    id: p.id,
    namaLengkap: p.namaLengkap,
    nip: p.nip,
    jabatan: p.jabatan,
    unitKerjaNama: p.unitKerja.name,
  }));

  // ponytail: satu halaman untuk seluruh rencana periode ini — skala BPS
  // Kaltara kecil, sama seperti ProyeksiPerencanaan.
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
    select: { id: true, namaJabatan: true, satker: { select: { name: true } } },
  });
  const formasiById = new Map(formasiRows.map((f) => [f.id, f]));

  const rencanaByPegawaiId = new Map<string, RencanaBadge[]>();
  const pengadaanRows: PengadaanRow[] = [];
  for (const r of rencanaRows) {
    const formasi = r.formasiJabatanId ? formasiById.get(r.formasiJabatanId) : undefined;
    if (r.pegawaiId) {
      const list = rencanaByPegawaiId.get(r.pegawaiId) ?? [];
      list.push({
        id: r.id,
        jenis: r.jenis,
        formasiNama: formasi?.namaJabatan ?? null,
        jumlah: r.jumlah,
        catatan: r.catatan,
        tanggalEfektif: r.tanggalEfektif,
        realisasiPada: r.realisasiPada,
      });
      rencanaByPegawaiId.set(r.pegawaiId, list);
    } else if (formasi) {
      pengadaanRows.push({
        id: r.id,
        jumlah: r.jumlah,
        catatan: r.catatan,
        tanggalEfektif: r.tanggalEfektif,
        realisasiPada: r.realisasiPada,
        formasiJabatanId: formasi.id,
        formasiNama: formasi.namaJabatan,
        satkerNama: formasi.satker.name,
      });
    }
  }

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
        select: { id: true, namaJabatan: true, satker: { select: { name: true } } },
        orderBy: { namaJabatan: "asc" },
      }),
    ]);
    formOptions = {
      pegawai: pegawaiAktif.map((p) => ({ id: p.id, nama: p.namaLengkap, nip: p.nip })),
      formasi: formasiAktif.map((f) => ({
        id: f.id,
        nama: f.namaJabatan,
        satker: f.satker.name,
      })),
    };
  }

  const saran = unwrap(
    await resolveSaranPromosiUseCase().execute({ unitKerjaIds: scope ?? undefined })
  );

  const basePath = `/perencanaan/rencana/${periodeId}`;
  const pageHref = (target: number) => {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (satkerIdFilter) qs.set("satkerId", satkerIdFilter);
    qs.set("page", String(target));
    return `${basePath}?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title={labelPeriode}
          description={
            periodeFinalized
              ? "Periode ini sudah difinalisasi — rencana terkunci sebagai baseline periode berikutnya."
              : "Cari pegawai dan buat rencana promosi, mutasi, atau keluar untuk periode ini."
          }
          action={
            <div className="flex items-center gap-2">
              {periodeFinalized ? (
                <span className="rounded-full bg-success/15 px-3 py-1.5 text-xs font-medium text-success">
                  Sudah difinalisasi
                </span>
              ) : (
                canWrite && (
                  <FinalisasiPeriodeButton periodeId={periodeId} labelPeriode={labelPeriode} />
                )
              )}
            </div>
          }
        />

        <PetaJabatanSatkerRail
          options={satkerRailOptions}
          satkerAktif={satkerIdFilter}
          params={sp}
          basePath={basePath}
        />

        <RencanaFilterBar basePath={basePath} />
      </div>

      <SaranPromosiPanel
        saran={saran}
        formOptions={formOptions}
        periodeId={periodeId}
        tahunPeriode={periode.tahun}
        periodeFinalized={periodeFinalized}
      />

      <RencanaPengadaanSection
        rows={pengadaanRows}
        formOptions={formOptions}
        periodeId={periodeId}
        tahunPeriode={periode.tahun}
        periodeFinalized={periodeFinalized}
      />

      <DataTableCard
        title="Daftar Pegawai"
        description={`${pegawaiTotal} pegawai aktif — buat rencana langsung dari baris pegawainya.`}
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
