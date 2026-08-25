import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import {
  requirePageRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveGetTimKerjaUseCase } from "@/application/composition/tim-kerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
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
import { Users } from "lucide-react";
import { AnggotaDrawer } from "../anggota-drawer";
import { AnggotaRowActions } from "../anggota-row-actions";
import type { AnggotaTimDetail } from "@/core/use-cases/tim-kerja/GetTimKerja";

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

  const out = unwrap(
    await resolveGetTimKerjaUseCase().execute({ id, unitKerjaIds }),
  );
  const tim = out.tim;

  const [fungsi, unit, ketuaPegawai, pegawaiAktif, allUnits] = await Promise.all([
    prisma.fungsiTim.findFirst({ where: { id: tim.fungsiTimId }, select: { kode: true, nama: true } }),
    prisma.unitKerja.findFirst({ where: { id: tim.unitKerjaId }, select: { name: true } }),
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
  ]);
  const ketuaNama = ketuaPegawai
    ? (await prisma.pegawai.findFirst({
        where: { id: ketuaPegawai.pegawaiId },
        select: { namaLengkap: true },
      }))?.namaLengkap ?? null
    : null;

  // Subtree unit kerja tim — untuk batasi pilihan pegawai PRIMARY di drawer.
  const subtreeSet = new Set<string>([tim.unitKerjaId]);
  const childrenByParent = new Map<string, string[]>();
  for (const u of allUnits) {
    if (!u.parentId) continue;
    childrenByParent.set(u.parentId, [
      ...(childrenByParent.get(u.parentId) ?? []),
      u.id,
    ]);
  }
  const queue = [tim.unitKerjaId];
  while (queue.length) {
    const uid = queue.shift()!;
    for (const child of childrenByParent.get(uid) ?? []) {
      if (!subtreeSet.has(child)) {
        subtreeSet.add(child);
        queue.push(child);
      }
    }
  }

  const satkerNamaById = new Map(allUnits.map((u) => [u.id, u.name] as const));

  const ANGGOTA_LABEL: Record<string, string> = { PRIMARY: "Utama", SECONDARY: "Tambahan" };
  const PERAN_LABEL: Record<string, string> = { KETUA: "Ketua", WAKIL: "Wakil", ANGGOTA: "Anggota" };
  const ANOMALI_LABEL: Record<string, string> = {
    LUAR_SATKER: "Luar satker",
    PEGAWAI_TIDAK_AKTIF: "Tidak aktif",
    PEGAWAI_DIHAPUS: "Dihapus",
  };

  function fmtTanggal(d: Date) {
    return d.toISOString().slice(0, 10);
  }

  function AnggotaRow({ a }: { a: AnggotaTimDetail }) {
    const pegawai = a.pegawai;
    const isSecondary = a.keanggotaan.jenis === "SECONDARY";
    const satkerAsal = pegawai ? satkerNamaById.get(pegawai.unitKerjaId) ?? "—" : "—";
    return (
      <TableRow>
        <TableCell>
          {pegawai ? pegawai.nama : <span className="text-muted-foreground italic">pegawai dihapus</span>}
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
        <TableCell>
          <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{ANGGOTA_LABEL[a.keanggotaan.jenis]}</span>
          {isSecondary && pegawai && pegawai.unitKerjaId !== tim.unitKerjaId && (
            <span className="ml-1 text-xs text-muted-foreground">{satkerAsal}</span>
          )}
        </TableCell>
        <TableCell>{PERAN_LABEL[a.keanggotaan.peran]}</TableCell>
        <TableCell className="text-muted-foreground">{fmtTanggal(a.keanggotaan.tglMulai)}</TableCell>
        {canWrite && (
          <TableCell className="text-right">
            <AnggotaRowActions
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
        description={
          fungsi ? `${fungsi.kode} — ${fungsi.nama}` : undefined
        }
        action={
          canWrite ? (
            <AnggotaDrawer
              timKerjaId={tim.id}
              pegawaiOptions={pegawaiAktif.map((p) => ({ id: p.id, nama: p.namaLengkap, unitKerjaId: p.unitKerjaId }))}
              subtreeUnitIds={[...subtreeSet]}
              timUnitKerjaId={tim.unitKerjaId}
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
            <TableHead>Jenis</TableHead>
            <TableHead>Peran</TableHead>
            <TableHead>TMT</TableHead>
            {canWrite && <TableHead className="text-right">Aksi</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {out.anggota.length === 0 && (
            <TableEmpty
              colSpan={canWrite ? 5 : 4}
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

      <div className="text-xs text-muted-foreground">
        <Link href="/tim-kerja" className="hover:underline">← Kembali ke daftar tim</Link>
      </div>
    </div>
  );
}
