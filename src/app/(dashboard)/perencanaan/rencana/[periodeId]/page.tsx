import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requirePageRole, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { JenisRencana } from "@/generated/prisma/enums";
import {
  resolveEnsurePeriodePerencanaanUseCase,
  resolveFindPeriodePerencanaanUseCase,
  resolveListPeriodePerencanaanUseCase,
} from "@/application/composition/periode-perencanaan";
import { resolveGetRencanaPeriodePageDataUseCase } from "@/application/composition/perencanaan";
import { resolveSaranPromosiUseCase } from "@/application/composition/abk";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { Button, Card, EmptyState, PageHeader } from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@bpsprovkaltara/design-system";
import { RencanaFilterBar } from "../rencana-filter-bar";
import { RencanaFormSheet } from "../rencana-form-drawer";
import { PeriodeTabs } from "../periode-tabs";
import { fmtRentangPeriode } from "../periode-format";
import {
  RencanaPegawaiTable,
  type RencanaBadge,
  type PengadaanRow,
  type SaranPromosiEntry,
} from "./rencana-pegawai-table";
import { FinalisasiPeriodeButton } from "./finalisasi-periode-button";
import { AppTablePagination } from "@/presentation/lib/ds-link";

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

  const pageData = unwrap(
    await resolveGetRencanaPeriodePageDataUseCase().execute({
      periodeId,
      scopeSatkerIds: scope,
      ...(satkerIdFilter && { satkerIdFilter }),
      ...(search && { search }),
      ...(jabatanFilter && { jabatan: jabatanFilter }),
      ...(jenisRencanaFilter && { jenisRencana: jenisRencanaFilter }),
      page,
      pageSize: PAGE_SIZE,
      includeFormOptions: canWrite,
    })
  );
  const rencanaRows = pageData.rencanaRows;
  const formasiById = new Map(
    pageData.formasiLabels.map((f) => [f.id, f])
  );
  const satkerOptions = pageData.satkerOptions;
  const pegawaiRows = pageData.pegawaiRows;
  const pegawaiTotal = pageData.pegawaiTotal;
  const jabatanOptions = pageData.jabatanOptions;
  const formOptions = pageData.formOptions;

  // Rencana → badge per pegawai + baris pengadaan anonim.
  const rencanaByPegawaiId = new Map<string, RencanaBadge[]>();
  const semuaPengadaanRows: PengadaanRow[] = [];
  for (const r of rencanaRows) {
    const formasi = r.formasiJabatanId ? formasiById.get(r.formasiJabatanId) : undefined;
    if (r.pegawaiId) {
      const list = rencanaByPegawaiId.get(r.pegawaiId) ?? [];
      list.push({
        id: r.id,
        jenis: r.jenis,
        formasiNama: formasi?.jabatanNama ?? null,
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
        formasiNama: formasi.jabatanNama,
        satkerNama: formasi.satkerNama,
      });
    }
  }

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
                      <RencanaFormSheet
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
          <AppTablePagination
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
