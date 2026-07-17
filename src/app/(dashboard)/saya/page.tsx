import { prisma } from "@/infrastructure/database/prisma/client";
import { HitungProyeksiPAK } from "@/core/use-cases/pak/HitungProyeksiPAK";
import { NAMA_BULAN } from "@/shared/utils/pak";
import {
  buildPageHref,
  getPageSkip,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { validateGateSiapUsul } from "@/shared/lib/usulan-gate";
import { BarChart3, TrendingUp, Award, CalendarCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { PageHeader } from "@/components/ui/page-header";
import { ListPagination } from "@/components/ui/list-pagination";
import { StatCard } from "@/components/ui/stat-card";

const PAGE_SIZE = 10;

const STATUS_USULAN_LABEL: Record<string, string> = {
  DRAFT: "Draf",
  SIAP_VERIFIKASI: "Menunggu verifikasi kepala",
  SIAP_USUL: "Siap diusulkan",
  DIUSULKAN: "Sudah diusulkan",
  DITOLAK: "Ditolak",
};

const STATUS_USULAN_ACCENT: Record<
  string,
  "brand" | "success" | "info" | "warning" | "danger"
> = {
  DRAFT: "info",
  SIAP_VERIFIKASI: "warning",
  SIAP_USUL: "brand",
  DIUSULKAN: "success",
  DITOLAK: "danger",
};

function fmtDate(d: Date | null | undefined): string {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value ?? "-"}</dd>
    </div>
  );
}

export default async function DataSayaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requirePageRole([AppRole.PEGAWAI]);
  const sp = await searchParams;
  const riwayatPage = parsePageParam(sp.riwayatPage);
  const penetapanPage = parsePageParam(sp.penetapanPage);
  const tahunSekarang = new Date().getFullYear();

  if (!session.user.pegawaiId) {
    return (
      <div className="mx-auto mt-16 max-w-lg space-y-3 text-center">
        <p className="text-lg font-semibold text-foreground">
          Akun belum ditautkan
        </p>
        <p className="text-sm text-muted-foreground">
          Akun Anda belum ditautkan ke data pegawai. Hubungi administrator HR
          untuk menautkan akun Anda.
        </p>
      </div>
    );
  }

  const pegawaiId = session.user.pegawaiId;

  const [
    pegawai,
    riwayatJabatan,
    totalRiwayatJabatan,
    dokumen,
    penetapan,
    totalPenetapan,
    proyeksi,
    usulanTerbaru,
  ] =
    await Promise.all([
      prisma.pegawai.findFirst({
        where: { id: pegawaiId, deletedAt: null },
        include: {
          unitKerja: { select: { name: true } },
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
        },
      }),
      prisma.riwayatJabatan.findMany({
        where: { pegawaiId },
        include: { unitKerja: { select: { name: true } } },
        orderBy: { tglMulai: "desc" },
        skip: getPageSkip(riwayatPage, PAGE_SIZE),
        take: PAGE_SIZE,
      }),
      prisma.riwayatJabatan.count({ where: { pegawaiId } }),
      prisma.dokumenKepegawaian.findMany({
        where: { pegawaiId, deletedAt: null },
        orderBy: { uploadedAt: "desc" },
      }),
      prisma.penetapanPak.findMany({
        where: { pegawaiId },
        include: { golongan: { select: { kode: true } } },
        orderBy: { tanggalPak: "desc" },
        skip: getPageSkip(penetapanPage, PAGE_SIZE),
        take: PAGE_SIZE,
      }),
      prisma.penetapanPak.count({ where: { pegawaiId } }),
      new HitungProyeksiPAK(prisma)
        .execute(pegawaiId, tahunSekarang)
        .then(unwrap)
        .catch(() => null),
      prisma.usulanKenaikanPangkat.findFirst({
        where: { pegawaiId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const gateBlocker =
    usulanTerbaru &&
    (usulanTerbaru.statusUsulan === "DRAFT" ||
      usulanTerbaru.statusUsulan === "SIAP_VERIFIKASI")
      ? validateGateSiapUsul(
          {
            statusAk: usulanTerbaru.statusAk,
            golonganAwalId: usulanTerbaru.golonganAwalId,
            golonganTujuanId: usulanTerbaru.golonganTujuanId,
            statusDokumen: usulanTerbaru.statusDokumen,
            statusUjiKompetensi: usulanTerbaru.statusUjiKompetensi,
            periodeId: usulanTerbaru.periodeId,
          },
          totalPenetapan > 0
        )
      : null;

  if (!pegawai) {
    return (
      <div className="mx-auto mt-16 max-w-lg text-center">
        <p className="text-muted-foreground">Data pegawai tidak ditemukan.</p>
      </div>
    );
  }
  const pageHref = (pageParam: string, target: number) =>
    buildPageHref(
      "/saya",
      {
        riwayatPage: String(riwayatPage),
        penetapanPage: String(penetapanPage),
      },
      pageParam,
      target
    );

  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader
        title="Data Saya"
        description="Informasi kepegawaian Anda (read-only)"
      />

      {/* Status Usulan Kenaikan Pangkat */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Status Usulan Kenaikan Pangkat
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!usulanTerbaru ? (
            <p className="text-sm text-muted-foreground">
              Belum ada usulan kenaikan pangkat yang diajukan untuk Anda.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                    STATUS_USULAN_ACCENT[usulanTerbaru.statusUsulan] === "success"
                      ? "bg-emerald-100 text-emerald-700"
                      : STATUS_USULAN_ACCENT[usulanTerbaru.statusUsulan] ===
                          "danger"
                        ? "bg-red-100 text-red-700"
                        : STATUS_USULAN_ACCENT[usulanTerbaru.statusUsulan] ===
                            "warning"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {STATUS_USULAN_LABEL[usulanTerbaru.statusUsulan] ??
                    usulanTerbaru.statusUsulan}
                </span>
                {usulanTerbaru.periodeNamaSnapshot && (
                  <span className="text-xs text-muted-foreground">
                    Periode {usulanTerbaru.periodeNamaSnapshot}
                  </span>
                )}
              </div>
              {gateBlocker && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                  <p className="text-xs font-medium text-amber-800">
                    Belum siap diusulkan
                  </p>
                  <p className="text-xs text-amber-700">{gateBlocker}</p>
                </div>
              )}
              {usulanTerbaru.statusUsulan === "DITOLAK" &&
                usulanTerbaru.catatanVerifikator && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2">
                    <p className="text-xs font-medium text-red-800">
                      Catatan verifikator
                    </p>
                    <p className="text-xs text-red-700">
                      {usulanTerbaru.catatanVerifikator}
                    </p>
                  </div>
                )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Profil */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profil Pegawai</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
            <Field label="Nama Lengkap" value={pegawai.namaLengkap} />
            <Field label="NIP" value={pegawai.nip} />
            <Field label="NIP BPS" value={pegawai.nipBps} />
            <Field label="Jabatan" value={pegawai.jabatan} />
            <Field label="Unit Kerja" value={pegawai.unitKerja.name} />
            <Field
              label="Golongan"
              value={pegawai.golonganRef?.kode ?? pegawai.golongan}
            />
            <Field label="Jenjang Jabatan" value={pegawai.jenjangJabatan?.nama} />
            <Field
              label="Status Kepegawaian"
              value={pegawai.statusKepegawaian ?? "-"}
            />
            <Field label="Status" value={pegawai.status} />
            <Field label="Tempat Lahir" value={pegawai.tempatLahir} />
            <Field label="Tanggal Lahir" value={fmtDate(pegawai.tanggalLahir)} />
            <Field label="Jenis Kelamin" value={pegawai.jenisKelamin} />
            <Field label="Agama" value={pegawai.agama} />
            <Field
              label="Pendidikan Terakhir"
              value={pegawai.pendidikanTerakhir}
            />
            <Field label="TMT CPNS" value={fmtDate(pegawai.tmtCpns)} />
            <Field label="TMT Golongan" value={fmtDate(pegawai.tmtGolongan)} />
            <Field label="TMT Jabatan" value={fmtDate(pegawai.tmtJabatan)} />
            <Field label="Tanggal Masuk" value={fmtDate(pegawai.tanggalMasuk)} />
          </dl>
        </CardContent>
      </Card>

      {/* Riwayat Jabatan */}
      {totalRiwayatJabatan > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Riwayat Jabatan</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Jabatan</TableHead>
                  <TableHead>Unit Kerja</TableHead>
                  <TableHead>Mulai</TableHead>
                  <TableHead>Selesai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {riwayatJabatan.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.jabatan}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.unitKerja.name}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(r.tglMulai)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(r.tglSelesai) === "-"
                        ? "Sekarang"
                        : fmtDate(r.tglSelesai)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <ListPagination
              page={riwayatPage}
              total={totalRiwayatJabatan}
              pageSize={PAGE_SIZE}
              hrefForPage={(target) => pageHref("riwayatPage", target)}
            />
          </CardContent>
        </Card>
      )}

      {/* Proyeksi PAK */}
      {proyeksi && proyeksi.lengkap && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Proyeksi Angka Kredit {tahunSekarang}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard
                title="AK Awal Tahun"
                value={proyeksi.nilaiPakAwal?.toFixed(2) ?? "-"}
                icon={<BarChart3 />}
                accent="brand"
              />
              <StatCard
                title="Perolehan/Tahun"
                value={
                  proyeksi.pakAkhirTahun != null && proyeksi.nilaiPakAwal != null
                    ? (proyeksi.pakAkhirTahun - proyeksi.nilaiPakAwal).toFixed(2)
                    : "-"
                }
                icon={<TrendingUp />}
                accent="success"
              />
              <StatCard
                title="PAK Akhir Tahun"
                value={proyeksi.pakAkhirTahun?.toFixed(2) ?? "-"}
                icon={<Award />}
                accent="info"
              />
              {proyeksi.bulanKenaikanPangkat !== null && (
                <StatCard
                  title="Est. Kenaikan Pangkat"
                  value={NAMA_BULAN[proyeksi.bulanKenaikanPangkat ?? 1] ?? "-"}
                  icon={<CalendarCheck />}
                  accent="warning"
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Penetapan PAK */}
      {totalPenetapan > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Riwayat Penetapan PAK</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Golongan</TableHead>
                  <TableHead className="text-right">Nilai PAK Lama</TableHead>
                  <TableHead className="text-right">AK Integrasi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {penetapan.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{fmtDate(p.tanggalPak)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {p.golongan?.kode ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      {p.nilaiPakLama.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right">
                      {p.nilaiAkIntegrasi.toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <ListPagination
              page={penetapanPage}
              total={totalPenetapan}
              pageSize={PAGE_SIZE}
              hrefForPage={(target) => pageHref("penetapanPage", target)}
            />
          </CardContent>
        </Card>
      )}

      {/* Dokumen */}
      {dokumen.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dokumen Kepegawaian</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {dokumen.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between py-2"
                >
                  <div>
                    <span className="text-sm font-medium text-foreground">
                      {d.nama}
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {d.jenis}
                    </span>
                  </div>
                  <a
                    href={d.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline"
                  >
                    Lihat
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
