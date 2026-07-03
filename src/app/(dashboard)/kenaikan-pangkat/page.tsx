import Link from "next/link";
import {
  TrendingUp,
  CircleCheck,
  CircleAlert,
  CheckCheck,
  FileWarning,
  GraduationCap,
  Send,
  BadgeCheck,
  Clock3,
  Clock6,
  SearchX,
} from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { DaftarKenaikanPangkat } from "@/core/use-cases/pak/DaftarKenaikanPangkat";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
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
import { PageHeader } from "@/components/ui/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { StatCard } from "@/components/ui/stat-card";
import { ListPagination } from "@/components/ui/list-pagination";
import { TableEmpty } from "@/components/ui/table-empty";
import {
  buildPageHref,
  getPageSlice,
  parsePageParam,
} from "@/shared/utils/pagination";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { TahunChips } from "./tahun-chips";

const PAGE_SIZE = 20;

export default async function PakPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole([
    AdminRole.SUPER_ADMIN,
    AdminRole.HR_ADMIN,
    AdminRole.HR_VIEWER,
  ]);
  const sp = await searchParams;
  const tahunSekarang = new Date().getFullYear();
  const rawTahun = typeof sp.tahun === "string" ? Number(sp.tahun) : NaN;
  const tahun =
    Number.isInteger(rawTahun) && rawTahun >= 2000 && rawTahun <= 2100
      ? rawTahun
      : tahunSekarang;
  const page = parsePageParam(sp.page);

  // ponytail: dua findMany JF-pegawai paralel — acceptable at hundreds of rows.
  // Gabungkan jadi satu use-case jika profiling menunjukkan bottleneck nyata.
  const [hasil, ringkasan] = await Promise.all([
    new DaftarKenaikanPangkat(prisma).execute(tahun).then(unwrap),
    new RingkasanKenaikanPangkat(prisma).execute(tahun).then(unwrap),
  ]);
  const pilihanTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];
  const rows = getPageSlice(hasil.baris, page, PAGE_SIZE);
  const pageHref = (target: number) =>
    buildPageHref("/kenaikan-pangkat", { ...sp, tahun: String(tahun) }, "page", target);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kenaikan Pangkat"
        description="Proyeksi angka kredit (PAK) bulanan dan perkiraan bulan kenaikan pangkat pejabat fungsional."
        action={
          <div className="flex items-center gap-2">
            <LinkButton variant="outline" href="/kenaikan-pangkat/periode">
              Master Periode
            </LinkButton>
            <LinkButton variant="outline" href="/kenaikan-pangkat/usulan">
              Usulan KP
            </LinkButton>
            <LinkButton variant="outline" href="/kenaikan-pangkat/pegawai">
              Data per Pegawai →
            </LinkButton>
          </div>
        }
      />

      <TahunChips pilihanTahun={pilihanTahun} tahunAktif={tahun} />

      {/* Kartu proyeksi ringkasan (existing) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          title="Diproyeksikan Naik Pangkat"
          value={String(hasil.baris.length)}
          helper={`tahun ${tahun}`}
          icon={<TrendingUp />}
          accent="success"
        />
        <StatCard
          title="Pegawai Dapat Diproyeksikan"
          value={String(hasil.totalDiproyeksikan)}
          helper="data jangkar lengkap"
          icon={<CircleCheck />}
          accent="brand"
        />
        <StatCard
          title="Data Belum Lengkap"
          value={String(hasil.totalDataTidakLengkap)}
          helper="penetapan PAK / capaian AK bulanan"
          icon={<CircleAlert />}
          accent="warning"
        />
      </div>

      {/* Kartu DSS (F5) — keputusan tindak lanjut */}
      <section aria-label="Ringkasan Keputusan Kenaikan Pangkat">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-content-tertiary">
          Ringkasan Tindak Lanjut — {tahun}
        </p>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {/* Memenuhi AK */}
          <StatCard
            title="Memenuhi AK"
            value={String(ringkasan.memenuhiAk)}
            helper={`dari ${ringkasan.totalJf} JF`}
            icon={<BadgeCheck />}
            accent="success"
          />
          {/* Layak 3 bulan */}
          <StatCard
            title="Layak ≤ 3 Bulan"
            value={String(ringkasan.layak3Bulan)}
            helper="proyeksi rata-rata AK bulanan*"
            icon={<Clock3 />}
            accent="success"
          />
          {/* Layak 6 bulan */}
          <StatCard
            title="Layak 4–6 Bulan"
            value={String(ringkasan.layak6Bulan)}
            helper="proyeksi rata-rata AK bulanan*"
            icon={<Clock6 />}
            accent="info"
          />
          {/* Data tidak lengkap */}
          <StatCard
            title="Data Jangkar Belum Lengkap"
            value={String(ringkasan.dataTidakLengkap)}
            helper="tanpa PAK / golongan"
            icon={<CircleAlert />}
            accent="warning"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3">
          {/* Perlu dokumen */}
          <Link
            href={`/kenaikan-pangkat/usulan?statusDokumen=BELUM_LENGKAP&tahun=${tahun}`}
            className="block"
          >
            <StatCard
              title="Perlu Dokumen"
              value={String(ringkasan.perluDokumen)}
              helper="memenuhi AK, dokumen belum lengkap"
              icon={<FileWarning />}
              accent="warning"
            />
          </Link>
          {/* Perlu uji kompetensi */}
          <StatCard
            title="Perlu Uji Kompetensi"
            value={String(ringkasan.perluUjiKompetensi)}
            helper="usulan belum lulus uji kompetensi"
            icon={<GraduationCap />}
            accent="accent"
          />
          {/* Siap usul */}
          <Link
            href={`/kenaikan-pangkat/usulan?statusUsulan=SIAP_USUL`}
            className="block"
          >
            <StatCard
              title="Siap Diusulkan"
              value={String(ringkasan.siapUsul)}
              helper="dokumen lengkap, menunggu pengajuan"
              icon={<Send />}
              accent="info"
            />
          </Link>
          {/* Sudah diusulkan */}
          <Link
            href={`/kenaikan-pangkat/usulan?statusUsulan=DIUSULKAN`}
            className="block"
          >
            <StatCard
              title="Sudah Diusulkan"
              value={String(ringkasan.sudahDiusulkan)}
              helper="usulan telah dikirimkan"
              icon={<CheckCheck />}
              accent="brand"
            />
          </Link>
        </div>

        <p className="mt-2 text-[10px] text-content-tertiary">
          * Proyeksi menggunakan rata-rata AK bulanan aktual (AkBulanan) yang telah
          diinput untuk tahun {tahun}. Bila belum ada data, diasumsikan predikat
          &ldquo;Baik&rdquo; (koefisien jenjang ÷ 12).
        </p>
      </section>

      <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
        <CardHeader>
          <CardTitle className="text-sm">
            Daftar Proyeksi Kenaikan Pangkat — {tahun}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pegawai yang proyeksi PAK-nya mencapai batas atas golongan dalam
            tahun berjalan.
          </p>
        </CardHeader>

        <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Pegawai</TableHead>
                <TableHead>Jenjang</TableHead>
                <TableHead>Gol.</TableHead>
                <TableHead className="text-right">PAK Awal</TableHead>
                <TableHead className="text-right">Total AK {tahun}</TableHead>
                <TableHead className="text-right">Batas Atas</TableHead>
                <TableHead>Bulan Naik</TableHead>
                <TableHead>Periode Usulan</TableHead>
                <TableHead className="text-right">PAK Akhir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {hasil.totalDiproyeksikan === 0 ? (
                <TableEmpty
                  colSpan={9}
                  title="Belum ada data PAK yang dapat diproyeksikan"
                  description={
                    <>
                      Tambahkan penetapan PAK lewat{" "}
                      <code className="text-foreground">POST /api/v1/penetapan-pak</code>{" "}
                      dan capaian AK bulanan lewat{" "}
                      <code className="text-foreground">POST /api/v1/ak-bulanan</code>.
                    </>
                  }
                />
              ) : hasil.baris.length === 0 ? (
                <TableEmpty
                  colSpan={9}
                  icon={SearchX}
                  title={`Tidak ada pegawai yang diproyeksikan naik pangkat pada ${tahun}`}
                />
              ) : null}
              {rows.map((b) => (
                <TableRow key={b.pegawaiId}>
                  <TableCell>
                    <Link
                      href={`/kenaikan-pangkat/pegawai/${b.pegawaiId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {b.namaLengkap}
                    </Link>
                    <div className="text-xs text-muted-foreground">{b.nip}</div>
                  </TableCell>
                  <TableCell>{b.jenjangNama ?? "-"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {b.golonganKode ?? "-"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {b.nilaiPakAwal.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {b.totalAkTahun.toFixed(3)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {b.batasAtas.toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge variant="approved">
                      {NAMA_BULAN[b.bulanKenaikanPangkat]}
                    </StatusBadge>
                  </TableCell>
                  <TableCell>
                    {b.periodeUsulanTerdekat ? (
                      <StatusBadge variant="secondary">
                        {NAMA_BULAN[b.periodeUsulanTerdekat.bulan]}{" "}
                        {b.periodeUsulanTerdekat.tahun}
                      </StatusBadge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {b.pakAkhirTahun.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
        </Table>
        <ListPagination
          page={page}
          total={hasil.baris.length}
          pageSize={PAGE_SIZE}
          hrefForPage={pageHref}
          className="border-t px-6 py-4 flex items-center justify-between gap-3 text-sm"
        />
      </Card>
    </div>
  );
}
