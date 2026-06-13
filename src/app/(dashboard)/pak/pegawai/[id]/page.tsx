import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { NAMA_BULAN } from "@/shared/utils/pak";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { PenetapanPakDialog } from "./penetapan-pak-form";
import { SkpTahunanDialog } from "./skp-tahunan-form";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import { DeletePenetapanButton, DeleteSkpButton } from "./pak-actions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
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
import { LinkButton } from "@/components/ui/link-button";
import { DetailHero } from "@/components/ui/detail-hero";
import { ListPagination } from "@/components/ui/list-pagination";

const PAGE_SIZE = 10;

function fmtDate(d: Date | null): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export default async function PakPegawaiDetailPage({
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
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;
  const penetapanPage = parsePageParam(sp.penetapanPage);
  const skpPage = parsePageParam(sp.skpPage);

  const [
    pegawai,
    penetapan,
    totalPenetapan,
    skp,
    totalSkp,
    golongan,
    predikat,
    proyeksi,
  ] =
    await Promise.all([
      prisma.pegawai.findFirst({
        where: { id, deletedAt: null },
        include: {
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
          unitKerja: { select: { name: true } },
        },
      }),
      prisma.penetapanPak.findMany({
        where: { pegawaiId: id },
        include: { golongan: { select: { kode: true } } },
        orderBy: { tanggalPak: "desc" },
        skip: getPageSkip(penetapanPage, PAGE_SIZE),
        take: PAGE_SIZE,
      }),
      prisma.penetapanPak.count({ where: { pegawaiId: id } }),
      prisma.skpTahunan.findMany({
        where: { pegawaiId: id },
        include: { predikatSkp: { select: { nama: true, pengali: true } } },
        orderBy: { tahun: "desc" },
        skip: getPageSkip(skpPage, PAGE_SIZE),
        take: PAGE_SIZE,
      }),
      prisma.skpTahunan.count({ where: { pegawaiId: id } }),
      prisma.golongan.findMany({
        select: { id: true, kode: true },
        orderBy: { batasAtas: "asc" },
      }),
      prisma.predikatSkp.findMany({
        select: { id: true, nama: true },
        orderBy: { pengali: "desc" },
      }),
      new HitungProyeksiPAK(prisma).execute(id, tahun).then(unwrap),
    ]);

  if (!pegawai) notFound();

  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];
  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      `/pak/pegawai/${pegawai.id}`,
      {
        tahun: String(tahun),
        penetapanPage: String(penetapanPage),
        skpPage: String(skpPage),
      },
      pageParam,
      target
    );

  return (
    <div className="space-y-6">
      <DetailHero
        backHref="/pak/pegawai"
        backLabel="Daftar Pegawai (PAK)"
        title={pegawai.namaLengkap}
        subtitle={pegawai.unitKerja.name}
        badges={
          <>
            {pegawai.jenjangJabatan && (
              <StatusBadge variant="secondary">
                {pegawai.jenjangJabatan.nama}
              </StatusBadge>
            )}
            {pegawai.golonganRef && (
              <StatusBadge variant="outline">
                Gol. {pegawai.golonganRef.kode}
              </StatusBadge>
            )}
          </>
        }
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Penetapan PAK</CardTitle>
          <PenetapanPakDialog
            pegawaiId={pegawai.id}
            golonganOptions={golongan}
          />
        </CardHeader>
        <CardContent>
          {totalPenetapan === 0 ? (
            <p className="mb-4 text-sm text-muted-foreground">
              Belum ada penetapan PAK.
            </p>
          ) : (
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Gol. (PAK)</TableHead>
                  <TableHead className="text-right">PAK Lama</TableHead>
                  <TableHead className="text-right">AK Integrasi</TableHead>
                  <TableHead className="text-right">PAK Awal</TableHead>
                  <TableHead>Bahan</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {penetapan.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{fmtDate(p.tanggalPak)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.golongan?.kode ?? "-"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {p.nilaiPakLama.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {p.nilaiAkIntegrasi.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {(p.nilaiPakLama + p.nilaiAkIntegrasi).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.bahanDinilai ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <DeletePenetapanButton penetapanId={p.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <ListPagination
            page={penetapanPage}
            total={totalPenetapan}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => pageHref("penetapanPage", target)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Predikat SKP Tahunan</CardTitle>
          <SkpTahunanDialog
            pegawaiId={pegawai.id}
            predikatOptions={predikat}
          />
        </CardHeader>
        <CardContent>
          {totalSkp === 0 ? (
            <p className="mb-4 text-sm text-muted-foreground">
              Belum ada predikat SKP.
            </p>
          ) : (
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Tahun</TableHead>
                  <TableHead>Predikat</TableHead>
                  <TableHead className="text-right">Pengali</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {skp.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.tahun}</TableCell>
                    <TableCell>{s.predikatSkp.nama}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {s.predikatSkp.pengali}
                    </TableCell>
                    <TableCell className="text-right">
                      <DeleteSkpButton skpId={s.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <ListPagination
            page={skpPage}
            total={totalSkp}
            pageSize={PAGE_SIZE}
            hrefForPage={(target) => pageHref("skpPage", target)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Proyeksi Bulanan</CardTitle>
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">Tahun:</span>
            {pilihanTahun.map((t) => (
              <LinkButton
                key={t}
                size="xs"
                variant={t === tahun ? "default" : "outline"}
                href={`/pak/pegawai/${pegawai.id}?tahun=${t}`}
              >
                {t}
              </LinkButton>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {!proyeksi.lengkap ? (
            <Alert variant="warning">
              <AlertTitle>Proyeksi tidak dapat dihitung.</AlertTitle>
              <AlertDescription>
                <ul className="ml-5 list-disc space-y-0.5 text-xs">
                  {proyeksi.keterangan.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">AK 1 Tahun</p>
                  <p className="font-medium">{proyeksi.akSatuTahun?.toFixed(3)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">AK 1 Bulan</p>
                  <p className="font-medium">{proyeksi.akSatuBulan?.toFixed(3)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Batas Atas</p>
                  <p className="font-medium">
                    {proyeksi.batasAtas?.toFixed(2) ?? "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Bulan Naik Pangkat
                  </p>
                  <p className="font-medium">
                    {proyeksi.bulanKenaikanPangkat
                      ? NAMA_BULAN[proyeksi.bulanKenaikanPangkat]
                      : "—"}
                  </p>
                </div>
              </div>
              <Table className="table-polished">
                <TableHeader>
                  <TableRow>
                    <TableHead>Bulan</TableHead>
                    <TableHead className="text-right">Nilai PAK</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proyeksi.proyeksi.map((b) => {
                    const naik = b.bulan === proyeksi.bulanKenaikanPangkat;
                    return (
                      <TableRow
                        key={b.bulan}
                        className={naik ? "bg-success/10" : ""}
                      >
                        <TableCell>
                          {NAMA_BULAN[b.bulan]}
                          {naik && (
                            <StatusBadge variant="approved" className="ml-2">
                              Naik pangkat
                            </StatusBadge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {b.nilaiPak.toFixed(3)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
