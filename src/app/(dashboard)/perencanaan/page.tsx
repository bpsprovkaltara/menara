import { Target, Users, Scale } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { RekapSelisih } from "@/core/use-cases/abk/RekapSelisih";
import { ValidasiExisting } from "@/core/use-cases/abk/ValidasiExisting";
import { requirePageRole } from "@/shared/lib/authz";
import { AdminRole } from "@/generated/prisma/client";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { LinkButton } from "@/components/ui/link-button";
import { StatCard } from "@/components/ui/stat-card";

/** Warna badge selisih: positif = kekurangan, negatif = kelebihan. */
function selisihClass(selisih: number): string {
  if (selisih > 0) return "bg-destructive/10 text-destructive";
  if (selisih < 0) return "bg-warning/15 text-warning";
  return "bg-success/10 text-success";
}

function fmtSelisih(selisih: number): string {
  return selisih > 0 ? `+${selisih}` : String(selisih);
}

export default async function PerencanaanPage() {
  await requirePageRole([
    AdminRole.SUPER_ADMIN,
    AdminRole.HR_ADMIN,
    AdminRole.HR_VIEWER,
  ]);
  const [rekap, validasi] = await Promise.all([
    new RekapSelisih(prisma).execute(),
    new ValidasiExisting(prisma).execute(),
  ]);

  // Pivot baris (satker × tahun) → matriks: satker sebagai baris, tahun sebagai kolom.
  const satkerMap = new Map<
    string,
    { id: string; nama: string; kode: string | null }
  >();
  for (const b of rekap.baris) {
    if (!satkerMap.has(b.satkerId)) {
      satkerMap.set(b.satkerId, {
        id: b.satkerId,
        nama: b.satkerNama,
        kode: b.satkerKode,
      });
    }
  }
  const satkers = [...satkerMap.values()].sort((a, b) =>
    (a.kode ?? "").localeCompare(b.kode ?? "")
  );
  const sel = (satkerId: string, tahun: number) =>
    rekap.baris.find((b) => b.satkerId === satkerId && b.tahun === tahun);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perencanaan Kebutuhan (ABK)"
        description="Kebutuhan vs ketersediaan pegawai per satuan kerja, berbasis Analisis Beban Kerja (Kepka 182 Tahun 2024)."
        action={
          <LinkButton variant="outline" href="/perencanaan/formasi">Daftar Formasi →</LinkButton>
        }
      />

      {rekap.baris.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="font-medium text-foreground">Belum ada data ABK.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambahkan jabatan lewat{" "}
              <code className="text-foreground">POST /api/v1/formasi-jabatan</code>{" "}
              lalu tetapkan angka tahunan lewat{" "}
              <code className="text-foreground">
                POST /api/v1/kebutuhan-pegawai
              </code>
              .
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <StatCard
              title="Total Kebutuhan"
              value={String(rekap.total.kebutuhan)}
              icon={<Target />}
              accent="info"
            />
            <StatCard
              title="Total Existing"
              value={String(rekap.total.existing)}
              icon={<Users />}
              accent="brand"
            />
            <StatCard
              title="Total Selisih"
              value={String(rekap.total.selisih)}
              icon={<Scale />}
              accent={
                rekap.total.selisih > 0
                  ? "warning"
                  : rekap.total.selisih < 0
                    ? "success"
                    : "brand"
              }
              helper={
                rekap.total.selisih > 0
                  ? "Kekurangan pegawai"
                  : rekap.total.selisih < 0
                    ? "Kelebihan pegawai"
                    : "Seimbang"
              }
            />
          </div>

          <Card className="overflow-x-auto rounded-2xl border-border-subtle p-0 shadow-elevation-1">
            <CardHeader>
              <CardTitle className="text-sm">
                Matriks Selisih per Satuan Kerja
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tiap sel: selisih (kebutuhan − existing). Positif = kekurangan.
              </p>
            </CardHeader>
            <Table className="table-polished">
              <TableHeader>
                <TableRow>
                  <TableHead>Satuan Kerja</TableHead>
                  {rekap.tahunTersedia.map((t) => (
                    <TableHead key={t} className="text-center">
                      {t}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {satkers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div className="font-medium text-foreground">
                        {s.nama}
                      </div>
                      {s.kode && (
                        <div className="text-xs text-muted-foreground">
                          {s.kode}
                        </div>
                      )}
                    </TableCell>
                    {rekap.tahunTersedia.map((t) => {
                      const cell = sel(s.id, t);
                      if (!cell) {
                        return (
                          <TableCell
                            key={t}
                            className="text-center text-muted-foreground"
                          >
                            –
                          </TableCell>
                        );
                      }
                      return (
                        <TableCell key={t} className="text-center">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${selisihClass(
                              cell.selisih
                            )}`}
                          >
                            {fmtSelisih(cell.selisih)}
                          </span>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {cell.kebutuhan} / {cell.existing}
                          </div>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Validasi Existing
                {validasi.tahun != null && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    — tahun {validasi.tahun}
                  </span>
                )}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Membandingkan angka <em>existing</em> dengan jumlah penugasan
                jabatan yang masih aktif.
              </p>
            </CardHeader>
            <CardContent>
              {validasi.cocok ? (
                <p className="text-sm text-success">
                  Semua angka existing cocok dengan penugasan aktif.
                </p>
              ) : (
                <Table className="table-polished">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Jabatan</TableHead>
                      <TableHead>Satuan Kerja</TableHead>
                      <TableHead className="text-center">Tercatat</TableHead>
                      <TableHead className="text-center">
                        Penugasan Aktif
                      </TableHead>
                      <TableHead className="text-center">Selisih</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validasi.ketidaksesuaian.map((k) => (
                      <TableRow key={k.formasiJabatanId}>
                        <TableCell>{k.namaJabatan}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {k.satkerNama}
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {k.existingTercatat}
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {k.penugasanAktif}
                        </TableCell>
                        <TableCell className="text-center font-medium text-destructive">
                          {fmtSelisih(k.selisih)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
