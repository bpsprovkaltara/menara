import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  requirePageRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveGetTimKerjaUseCase } from "@/application/composition/tim-kerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { NotFoundError } from "@/core/errors/domain-error";
import { kumpulkanSubtreeUnit } from "@/shared/lib/kepala-scope";
import {
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { TableEmpty } from "@bpsprovkaltara/design-system";
import { History, Users } from "lucide-react";
import { AnggotaDrawer } from "../anggota-drawer";
import { AnggotaRowActions } from "../anggota-row-actions";
import { SectionCard } from "@/components/ui/section-card";
import type { AnggotaTimDetail } from "@/core/use-cases/tim-kerja/GetTimKerja";

const ANGGOTA_LABEL: Record<string, string> = { PRIMARY: "Utama", SECONDARY: "Tambahan" };
const PERAN_LABEL: Record<string, string> = { KETUA: "Ketua", WAKIL: "Wakil", ANGGOTA: "Anggota" };
const ANOMALI_LABEL: Record<string, string> = {
  LUAR_SATKER: "Luar satker",
  PEGAWAI_TIDAK_AKTIF: "Tidak aktif",
  PEGAWAI_DIHAPUS: "Dihapus",
};

function fmt(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default async function TimKerjaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
    AppRole.KEPALA,
  ]);
  const canWrite =
    session.user.role === AppRole.SUPER_ADMIN ||
    session.user.role === AppRole.ADMIN;
  const unitKerjaIds = await resolveUnitScopeForSession(session);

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

  const [fungsi, unit, ketuaKeanggotaan, pegawaiAktif, allUnits, riwayatRows, primaryRows] =
    await Promise.all([
      prisma.fungsiTim.findFirst({
        where: { id: tim.fungsiTimId },
        select: { kode: true, nama: true },
      }),
      prisma.unitKerja.findFirst({
        where: { id: tim.unitKerjaId },
        select: { name: true },
      }),
      prisma.keanggotaanTim.findFirst({
        where: { timKerjaId: tim.id, peran: "KETUA", tglSelesai: null },
        select: { pegawaiId: true },
      }),
      prisma.pegawai.findMany({
        where: { deletedAt: null, status: "AKTIF" },
        select: { id: true, namaLengkap: true, unitKerjaId: true },
        orderBy: { namaLengkap: "asc" },
      }),
      prisma.unitKerja.findMany({
        where: { deletedAt: null },
        select: { id: true, parentId: true, name: true },
      }),
      // Seluruh keanggotaan (termasuk tertutup) urut tglMulai desc — spec §10.2.
      prisma.keanggotaanTim.findMany({
        where: { timKerjaId: tim.id },
        orderBy: { tglMulai: "desc" },
        include: { pegawai: { select: { namaLengkap: true } } },
      }),
      // Tim utama aktif seluruh pegawai — untuk peringatan per-pegawai di drawer.
      prisma.keanggotaanTim.findMany({
        where: { jenis: "PRIMARY", tglSelesai: null },
        select: {
          pegawaiId: true,
          tim: { select: { nama: true } },
        },
      }),
    ]);

  const ketuaNama = ketuaKeanggotaan
    ? (
        await prisma.pegawai.findFirst({
          where: { id: ketuaKeanggotaan.pegawaiId },
          select: { namaLengkap: true },
        })
      )?.namaLengkap ?? null
    : null;

  const subtreeSet = new Set(
    kumpulkanSubtreeUnit(allUnits, tim.unitKerjaId).concat(tim.unitKerjaId),
  );
  const satkerNamaById = new Map(allUnits.map((u) => [u.id, u.name] as const));
  const primaryTimByPegawai: Record<string, string> = Object.fromEntries(
    primaryRows.map((r) => [r.pegawaiId, r.tim.nama]),
  );

  function AnggotaRow({ a }: { a: AnggotaTimDetail }) {
    const pegawai = a.pegawai;
    const isSecondary = a.keanggotaan.jenis === "SECONDARY";
    const satkerAsal = pegawai
      ? (satkerNamaById.get(pegawai.unitKerjaId) ?? null)
      : null;
    // Spec §10.2: anggota SECONDARY lintas satker menampilkan nama satker
    // asalnya di kolom Jabatan supaya keadaannya terbaca sah.
    const jabatanCell = isSecondary && satkerAsal && pegawai && pegawai.unitKerjaId !== tim.unitKerjaId
      ? `${pegawai.jabatan} · satker asal: ${satkerAsal}`
      : (pegawai?.jabatan ?? "—");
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
              title={ANOMALI_LABEL[an.kode]}
              className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
            >
              {ANOMALI_LABEL[an.kode]}
            </span>
          ))}
        </TableCell>
        <TableCell className="text-muted-foreground">{jabatanCell}</TableCell>
        <TableCell>{PERAN_LABEL[a.keanggotaan.peran]}</TableCell>
        <TableCell>
          <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
            {ANGGOTA_LABEL[a.keanggotaan.jenis]}
          </span>
        </TableCell>
        <TableCell className="text-muted-foreground">
          {fmt(a.keanggotaan.tglMulai)}
        </TableCell>
        {canWrite && (
          <TableCell className="text-right">
            <AnggotaRowActions
              timKerjaId={tim.id}
              keanggotaanId={a.keanggotaan.id}
              peran={a.keanggotaan.peran}
              jenis={a.keanggotaan.jenis}
            />
          </TableCell>
        )}
      </TableRow>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tim.nama}
        description={fungsi ? `${fungsi.kode} — ${fungsi.nama}` : undefined}
        action={
          canWrite ? (
            <AnggotaDrawer
              timKerjaId={tim.id}
              pegawaiOptions={pegawaiAktif.map((p) => ({
                id: p.id,
                nama: p.namaLengkap,
                unitKerjaId: p.unitKerjaId,
              }))}
              subtreeUnitIds={[...subtreeSet]}
              timUnitKerjaId={tim.unitKerjaId}
              primaryTimByPegawai={primaryTimByPegawai}
            />
          ) : null
        }
      />

      <div className="text-sm text-muted-foreground">
        Satker: {unit?.name ?? "—"} · Ketua: {ketuaNama ?? "—"}
      </div>

      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Anggota</TableHead>
            <TableHead>Jabatan</TableHead>
            <TableHead>Peran</TableHead>
            <TableHead>Jenis</TableHead>
            <TableHead>TMT</TableHead>
            {canWrite && <TableHead className="text-right">Aksi</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {out.anggota.length === 0 && (
            <TableEmpty
              colSpan={canWrite ? 6 : 5}
              icon={Users}
              title="Belum ada anggota aktif"
              description="Tambah anggota pertama ke tim ini."
            />
          )}
          {out.anggota.map((a) => (
            <AnggotaRow key={a.keanggotaan.id} a={a} />
          ))}
        </TableBody>
      </Table>

      <SectionCard title="Riwayat Keanggotaan" icon={<History className="h-4 w-4" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pegawai</TableHead>
              <TableHead>Rentang</TableHead>
              <TableHead>Peran</TableHead>
              <TableHead>Jenis</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {riwayatRows.length === 0 && (
              <TableEmpty
                colSpan={4}
                icon={History}
                title="Belum ada riwayat"
                description="Seluruh keanggotaan tim ini, termasuk yang tertutup, akan tampil di sini."
              />
            )}
            {riwayatRows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.pegawai.namaLengkap}</TableCell>
                <TableCell className="text-muted-foreground">
                  {fmt(r.tglMulai)} – {r.tglSelesai ? fmt(r.tglSelesai) : "sekarang"}
                </TableCell>
                <TableCell>{PERAN_LABEL[r.peran]}</TableCell>
                <TableCell>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                    {ANGGOTA_LABEL[r.jenis]}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>

      <div className="text-xs text-muted-foreground">
        <Link href="/tim-kerja" className="hover:underline">
          ← Kembali ke daftar tim
        </Link>
      </div>
    </div>
  );
}
