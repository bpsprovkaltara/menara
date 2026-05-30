import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { PenetapanPakForm } from "./penetapan-pak-form";
import { SkpTahunanForm } from "./skp-tahunan-form";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import { DeletePenetapanButton, DeleteSkpButton } from "./pak-actions";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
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

  const [pegawai, penetapan, skp, golongan, predikat, proyeksi] =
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
      }),
      prisma.skpTahunan.findMany({
        where: { pegawaiId: id },
        include: { predikatSkp: { select: { nama: true, pengali: true } } },
        orderBy: { tahun: "desc" },
      }),
      prisma.golongan.findMany({
        select: { id: true, kode: true },
        orderBy: { batasAtas: "asc" },
      }),
      prisma.predikatSkp.findMany({
        select: { id: true, nama: true },
        orderBy: { pengali: "desc" },
      }),
      new HitungProyeksiPAK(prisma).execute(id, tahun),
    ]);

  if (!pegawai) notFound();

  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/pak/pegawai"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Daftar Pegawai (PAK)
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-foreground">
          {pegawai.namaLengkap}
        </h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusBadge variant="secondary">{pegawai.unitKerja.name}</StatusBadge>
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
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Penetapan PAK</CardTitle>
        </CardHeader>
        <CardContent>
          {penetapan.length === 0 ? (
            <p className="mb-4 text-sm text-muted-foreground">
              Belum ada penetapan PAK.
            </p>
          ) : (
            <Table className="mb-5">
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
          <div className="border-t border-border pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Tambah penetapan baru
            </h3>
            <PenetapanPakForm pegawaiId={pegawai.id} golonganOptions={golongan} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Predikat SKP Tahunan</CardTitle>
        </CardHeader>
        <CardContent>
          {skp.length === 0 ? (
            <p className="mb-4 text-sm text-muted-foreground">
              Belum ada predikat SKP.
            </p>
          ) : (
            <Table className="mb-5">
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
          <div className="border-t border-border pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Set predikat (upsert per tahun)
            </h3>
            <SkpTahunanForm pegawaiId={pegawai.id} predikatOptions={predikat} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Proyeksi Bulanan</CardTitle>
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">Tahun:</span>
            {pilihanTahun.map((t) => (
              <Button
                key={t}
                size="xs"
                variant={t === tahun ? "default" : "outline"}
                asChild
              >
                <Link href={`/pak/pegawai/${pegawai.id}?tahun=${t}`}>{t}</Link>
              </Button>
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
              <Table>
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
