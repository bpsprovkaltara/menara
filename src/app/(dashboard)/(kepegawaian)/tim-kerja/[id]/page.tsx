import Link from "next/link";
import { notFound } from "next/navigation";
import {
  requireScopedPage,
} from "@/shared/lib/authz";
import { DASHBOARD_ROLES } from "@/shared/lib/roles";
import { AppRole } from "@/generated/prisma/enums";
import {
  resolveGetTimKerjaUseCase,
  resolveListFungsiTimUseCase,
  resolveListRiwayatTimKerjaUseCase,
  resolveOpsiAnggotaTimUseCase,
} from "@/application/composition/tim-kerja";
import { resolveListJabatanPenugasanUseCase } from "@/application/composition/jabatan-penugasan";
import { resolveListUnitKerjaUseCase } from "@/application/composition/unit-kerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { NotFoundError } from "@/core/errors/domain-error";
import { PageHeader } from "@/presentation/components/ui/page-header";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { AlertTriangle, Users } from "lucide-react";
import { AnggotaDrawer } from "../anggota-drawer";
import { AnggotaRowActions } from "../anggota-row-actions";
import { TimFormSheet } from "../tim-form-drawer";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import {
  DataTableCard,
} from "@/presentation/components/patterns/data-table-card";
import { JENIS_SATKER_LABELS } from "@/shared/constants";
import { JENIS_SATKER_OPTIONS, type TimKerjaFormOptions } from "../tim-form-shared";
import type { AnggotaTimDetail } from "@/core/use-cases/tim-kerja/GetTimKerja";
import {
  satkerDalamCakupan,
  satkerLuarCakupanDenganAnggota,
} from "../satker-sections";

const ANOMALI_LABEL: Record<string, string> = {
  PEGAWAI_TIDAK_AKTIF: "Tidak aktif",
  PEGAWAI_DIHAPUS: "Dihapus",
};

function fmt(d: Date | null) {
  return d ? d.toISOString().slice(0, 10) : "";
}

function masaAktifLabel(tglMulai: Date | null, tglSelesai: Date | null): string {
  if (!tglMulai && !tglSelesai) return "Tidak terbatas";
  return `${fmt(tglMulai) || "…"} – ${tglSelesai ? fmt(tglSelesai) : "sekarang"}`;
}

export default async function TimKerjaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { session, scope: unitKerjaIds } = await requireScopedPage(
    DASHBOARD_ROLES
  );
  const canWrite =
    session.user.role === AppRole.SUPER_ADMIN ||
    session.user.role === AppRole.ADMIN;

  let out;
  try {
    out = unwrap(
      await resolveGetTimKerjaUseCase().execute({ id, unitKerjaIds }),
    );
  } catch (e) {
    // Tim di luar scope KEPALA / tidak ada → halaman 404, bukan error boundary.
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const tim = out.tim;

  const [fungsiListRes, jabatanListRes, opsiPegawaiRes, unitListRes, riwayatRes] =
    await Promise.all([
      resolveListFungsiTimUseCase().execute({}),
      resolveListJabatanPenugasanUseCase().execute({}),
      resolveOpsiAnggotaTimUseCase().execute(),
      resolveListUnitKerjaUseCase().execute({}),
      resolveListRiwayatTimKerjaUseCase().execute(tim.id),
    ]);
  const fungsiList = unwrap(fungsiListRes);
  const jabatanList = unwrap(jabatanListRes);
  const pegawaiAktif = unwrap(opsiPegawaiRes).pegawai;
  const allUnits = unwrap(unitListRes).data.map((u) => ({
    id: u.id,
    parentId: u.parentId,
    name: u.name,
    jenisSatker: u.jenisSatker,
    kodeBps: u.kodeBps,
  }));
  const riwayatRows = unwrap(riwayatRes).rows;
  const fungsi = fungsiList.find((f) => f.id === tim.fungsiTimId) ?? null;

  const anggotaBySatker = new Map<string, AnggotaTimDetail[]>();
  for (const a of out.anggota) {
    const key = a.keanggotaan.unitKerjaId;
    const list = anggotaBySatker.get(key) ?? [];
    list.push(a);
    anggotaBySatker.set(key, list);
  }

  const satkerList = satkerDalamCakupan(
    allUnits,
    tim.berlakuPadaJenisSatker,
    unitKerjaIds,
  );
  const satkerLuarCakupan = satkerLuarCakupanDenganAnggota(
    allUnits,
    tim.berlakuPadaJenisSatker,
    [...anggotaBySatker.keys()],
    unitKerjaIds,
  );

  const jabatanNamaById = new Map(jabatanList.map((j) => [j.id, j.nama]));
  const slotOptions = tim.jabatanPenugasanIds.map((slotId) => ({
    id: slotId,
    nama: jabatanNamaById.get(slotId) ?? slotId,
  }));
  const slotLabel = slotOptions.map((s) => s.nama).join(", ") || "—";

  // Pegawai terdaftar di satker (unitKerjaId), jadi pilihan anggota per satker
  // cukup satker itu sendiri.
  const subtreeBySatker: Record<string, string[]> = {};
  for (const s of satkerList) {
    subtreeBySatker[s.id] = [s.id];
  }

  const formOptions: TimKerjaFormOptions = {
    unitKerja: satkerList.map((s) => ({ id: s.id, nama: s.name })),
    fungsi: fungsiList.map((f) => ({ id: f.id, kode: f.kode, nama: f.nama })),
    jabatanPenugasan: jabatanList.map((j) => ({
      id: j.id,
      kode: j.kode,
      nama: j.nama,
    })),
  };

  const riwayatScoped = Array.isArray(unitKerjaIds)
    ? riwayatRows.filter((r) =>
        unitKerjaIds.includes(r.keanggotaan.unitKerjaId)
      )
    : riwayatRows;

  function AnggotaRow({ a }: { a: AnggotaTimDetail }) {
    const pegawai = a.pegawai;
    const jabatanNama =
      jabatanNamaById.get(a.keanggotaan.jabatanPenugasanId) ?? "—";
    return (
      <TableRow>
        <TableCell>
          {pegawai ? (
            pegawai.nama
          ) : (
            <span className="italic text-muted-foreground">pegawai dihapus</span>
          )}
          {pegawai && (
            <div className="text-xs text-muted-foreground">{pegawai.nip}</div>
          )}
          {a.anomali.map((an) => (
            <span
              key={an.kode}
              title={ANOMALI_LABEL[an.kode] ?? an.kode}
              className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
            >
              {ANOMALI_LABEL[an.kode] ?? an.kode}
            </span>
          ))}
        </TableCell>
        <TableCell className="text-muted-foreground">{jabatanNama}</TableCell>
        <TableCell className="text-muted-foreground">
          {fmt(a.keanggotaan.tglMulai)}
        </TableCell>
        {canWrite && (
          <TableCell className="text-right">
            <AnggotaRowActions
              timKerjaId={tim.id}
              keanggotaanId={a.keanggotaan.id}
              jabatanPenugasanId={a.keanggotaan.jabatanPenugasanId}
              slotOptions={slotOptions}
            />
          </TableCell>
        )}
      </TableRow>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <PageHeader
          title={tim.nama}
          description={
            fungsi ? `${fungsi.kode} — ${fungsi.nama}` : "Tanpa fungsi"
          }
          action={
            canWrite ? (
              <div className="flex flex-wrap justify-end gap-2">
                <TimFormSheet
                  options={formOptions}
                  row={{
                    id: tim.id,
                    nama: tim.nama,
                    fungsiTimId: tim.fungsiTimId,
                    deskripsi: tim.deskripsi,
                    berlakuPadaJenisSatker: tim.berlakuPadaJenisSatker,
                    jabatanPenugasanIds: tim.jabatanPenugasanIds,
                    tglMulai: fmt(tim.tglMulai),
                    tglSelesai: fmt(tim.tglSelesai),
                  }}
                />
                <AnggotaDrawer
                  timKerjaId={tim.id}
                  satkerOptions={satkerList.map((s) => ({
                    id: s.id,
                    nama: s.name,
                  }))}
                  slotOptions={slotOptions}
                  pegawaiOptions={pegawaiAktif}
                  subtreeBySatker={subtreeBySatker}
                />
              </div>
            ) : null
          }
        />
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-content-tertiary">Cakupan</dt>
            <dd className="mt-1 flex flex-wrap gap-1">
              {JENIS_SATKER_OPTIONS.filter((o) =>
                tim.berlakuPadaJenisSatker.includes(o.value),
              ).map((o) => (
                <StatusBadge key={o.value} variant="outline">
                  {JENIS_SATKER_LABELS[o.value]}
                </StatusBadge>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-content-tertiary">Masa aktif</dt>
            <dd className="mt-1 text-content-secondary">
              {masaAktifLabel(tim.tglMulai, tim.tglSelesai)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-content-tertiary">Slot</dt>
            <dd className="mt-1 text-content-secondary">{slotLabel}</dd>
          </div>
        </dl>
      </div>

      {satkerList.map((satker) => {
        const anggota = anggotaBySatker.get(satker.id) ?? [];
        const jenisLabel = JENIS_SATKER_LABELS[satker.jenisSatker];
        return (
          <SectionCard
            key={satker.id}
            title={satker.name}
            description={jenisLabel}
            icon={<Users className="h-4 w-4" />}
          >
            {anggota.length === 0 ? (
              <p className="text-sm text-content-tertiary">Belum diisi</p>
            ) : (
              <Table className="table-polished">
                <TableHeader>
                  <TableRow>
                    <TableHead>Anggota</TableHead>
                    <TableHead>Jabatan penugasan</TableHead>
                    <TableHead>TMT</TableHead>
                    {canWrite && (
                      <TableHead className="text-right">Aksi</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {anggota.map((a) => (
                    <AnggotaRow key={a.keanggotaan.id} a={a} />
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCard>
        );
      })}

      {satkerLuarCakupan.map((satker) => {
        const anggota = anggotaBySatker.get(satker.id) ?? [];
        const jenisLabel = JENIS_SATKER_LABELS[satker.jenisSatker];
        return (
          <SectionCard
            key={satker.id}
            title={satker.name}
            description={jenisLabel}
            icon={<AlertTriangle className="h-4 w-4" />}
            headerExtra={
              <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
                Masih aktif di luar cakupan
              </p>
            }
          >
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Anggota</TableHead>
                  <TableHead>Jabatan penugasan</TableHead>
                  <TableHead>TMT</TableHead>
                  {canWrite && (
                    <TableHead className="text-right">Aksi</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {anggota.map((a) => (
                  <AnggotaRow key={a.keanggotaan.id} a={a} />
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        );
      })}

      <DataTableCard
        title="Riwayat Keanggotaan"
        description="Seluruh keanggotaan tim ini, termasuk yang tertutup."
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Satker</TableHead>
              <TableHead>Jabatan penugasan</TableHead>
              <TableHead>Rentang</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {riwayatScoped.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-8 text-center text-sm text-content-tertiary"
                >
                  Belum ada riwayat.
                </TableCell>
              </TableRow>
            ) : (
              riwayatScoped.map((r) => (
                <TableRow key={r.keanggotaan.id}>
                  <TableCell>{r.pegawaiNama}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.satkerNama}
                  </TableCell>
                  <TableCell>{r.jabatanPenugasanNama}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {fmt(r.keanggotaan.tglMulai)} – {r.keanggotaan.tglSelesai ? fmt(r.keanggotaan.tglSelesai) : "sekarang"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </DataTableCard>

      <div className="text-xs text-muted-foreground">
        <Link href="/tim-kerja" className="hover:underline">
          ← Kembali ke daftar tim
        </Link>
      </div>
    </div>
  );
}
