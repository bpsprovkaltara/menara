import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { ModulPoin } from "@/generated/prisma/client";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { ProfilPengembanganForm } from "./profil-form";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import { HitungMutasiDialog, HitungTugasBelajarDialog } from "./score-forms";
import {
  DeletePenilaianMutasiButton,
  DeletePenilaianTbButton,
} from "./score-actions";
import { DetailHero } from "@/components/ui/detail-hero";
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
import { ListPagination } from "@/components/ui/list-pagination";

const PAGE_SIZE = 10;

export default async function MutasiPegawaiDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AdminRole.SUPER_ADMIN,
    AdminRole.HR_ADMIN,
    AdminRole.HR_VIEWER,
  ]);
  const { id } = await params;
  const sp = await searchParams;
  const mutasiPage = parsePageParam(sp.mutasiPage);
  const tbPage = parsePageParam(sp.tbPage);

  const [
    pegawai,
    mutasiList,
    totalMutasi,
    tbList,
    totalTb,
    parameter,
  ] = await Promise.all([
    prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: {
        profilPengembangan: true,
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
      },
    }),
    prisma.penilaianMutasi.findMany({
      where: { pegawaiId: id },
      orderBy: { periode: "desc" },
      skip: getPageSkip(mutasiPage, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.penilaianMutasi.count({ where: { pegawaiId: id } }),
    prisma.penilaianTugasBelajar.findMany({
      where: { pegawaiId: id },
      orderBy: { periode: "desc" },
      skip: getPageSkip(tbPage, PAGE_SIZE),
      take: PAGE_SIZE,
    }),
    prisma.penilaianTugasBelajar.count({ where: { pegawaiId: id } }),
    prisma.parameterPoin.findMany({
      select: { modul: true, kriteria: true, label: true },
    }),
  ]);

  if (!pegawai) notFound();
  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      `/mutasi/pegawai/${pegawai.id}`,
      {
        mutasiPage: String(mutasiPage),
        tbPage: String(tbPage),
      },
      pageParam,
      target
    );

  // Opsi dropdown profil diambil dari `parameter_poin` agar selalu sinkron
  // dengan tabel referensi yang dapat diubah admin.
  const labelsFor = (modul: ModulPoin, kriteria: string): string[] =>
    parameter
      .filter((p) => p.modul === modul && p.kriteria === kriteria && p.label)
      .map((p) => p.label!);

  const profil = pegawai.profilPengembangan;

  return (
    <div className="space-y-6">
      <DetailHero
        backHref="/mutasi/pegawai"
        backLabel="Daftar Pegawai (Mutasi)"
        title={pegawai.namaLengkap}
        subtitle={pegawai.unitKerja.name}
        badges={
          pegawai.jenjangJabatan ? (
            <StatusBadge variant="secondary">
              {pegawai.jenjangJabatan.nama}
            </StatusBadge>
          ) : undefined
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Profil Pengembangan</CardTitle>
          <p className="text-xs text-muted-foreground">
            Masukan untuk skoring Mutasi dan Tugas Belajar. Penyimpanan ulang
            menimpa nilai sebelumnya.
          </p>
        </CardHeader>
        <CardContent>
          <ProfilPengembanganForm
            pegawaiId={pegawai.id}
            defaults={{
              statusPasangan: profil?.statusPasangan ?? null,
              statusOrangTua: profil?.statusOrangTua ?? null,
              pengalamanKetuaTim: profil?.pengalamanKetuaTim ?? false,
              pengelolaAnggaran: profil?.pengelolaAnggaran ?? false,
              agenPerubahan: profil?.agenPerubahan ?? null,
              statusIst: profil?.statusIst ?? null,
              statusTbIb: profil?.statusTbIb ?? null,
            }}
            options={{
              pasangan: labelsFor(ModulPoin.MUTASI, "Pasangan"),
              orangTua: labelsFor(ModulPoin.MUTASI, "Orang Tua"),
              agenPerubahan: labelsFor(ModulPoin.TBIB, "CA/CC"),
              ist: labelsFor(ModulPoin.TBIB, "IST Propinsi/Kabupaten"),
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Penilaian Mutasi</CardTitle>
          <HitungMutasiDialog pegawaiId={pegawai.id} />
        </CardHeader>
        <CardContent>
          {totalMutasi === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada penilaian mutasi.
            </p>
          ) : (
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead className="text-right">Total Poin</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {mutasiList.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.periode}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.jenisMutasi ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge variant="secondary">
                        {p.totalPoin}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DeletePenilaianMutasiButton id={p.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <ListPagination
            page={mutasiPage}
            total={totalMutasi}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => pageHref("mutasiPage", target)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Penilaian Tugas Belajar</CardTitle>
          <HitungTugasBelajarDialog pegawaiId={pegawai.id} />
        </CardHeader>
        <CardContent>
          {totalTb === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada penilaian tugas belajar.
            </p>
          ) : (
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Periode</TableHead>
                  <TableHead>Jenjang Tujuan</TableHead>
                  <TableHead className="text-right">Total Poin</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {tbList.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.periode}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.jenjangTujuan ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <StatusBadge variant="secondary">
                        {p.totalPoin}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DeletePenilaianTbButton id={p.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <ListPagination
            page={tbPage}
            total={totalTb}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => pageHref("tbPage", target)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
