import { notFound } from "next/navigation";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { DetailHero } from "@/components/ui/detail-hero";
import { resolveHeroTheme } from "@/components/ui/detail-hero-theme";
import { SetBreadcrumbLabel } from "@/components/layout/set-breadcrumb-label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@bpsprovkaltara/design-system";
import { SkenarioSimulasi } from "./skenario-simulasi";
import { resolvePakAnchor } from "@/core/use-cases/pak/resolve-pak-anchor";

export default async function SimulasiSkenarioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
  ]);
  const { id } = await params;

  const [pegawai, predikat, savedScenarios, akBulananRows, periodeRows] = await Promise.all([
    prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: {
        jenjangJabatan: { select: { nama: true, koefisienTahunan: true } },
        golonganRef: { select: { kode: true, batasAtas: true } },
        unitKerja: { select: { name: true } },
      },
    }),
    prisma.predikatSkp.findMany({
      select: { id: true, nama: true, pengali: true },
      orderBy: { pengali: "desc" },
    }),
    prisma.skenarioProyeksi.findMany({
      where: { pegawaiId: id },
      include: {
        predikatAsumsi: { select: { nama: true } },
        details: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    // Load 3 years of AkBulanan for AKTUAL_PLUS_PROYEKSI
    prisma.akBulanan.findMany({
      where: {
        pegawaiId: id,
        tahun: { gte: new Date().getFullYear() - 2 },
      },
      select: { tahun: true, bulan: true, akFinal: true },
      orderBy: [{ tahun: "asc" }, { bulan: "asc" }],
    }),
    // Active KP periods for recommendation
    prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { tahun: true, tanggalEfektif: true, nama: true },
      orderBy: { tanggalEfektif: "asc" },
    }),
  ]);

  if (!pegawai) notFound();

  const penetapan = await prisma.penetapanPak.findFirst({
    where: { pegawaiId: id },
    orderBy: { tanggalPak: "desc" },
    include: { golongan: { select: { batasAtas: true } } },
  });

  const anchor = resolvePakAnchor(penetapan, {
    targetAk:
      penetapan?.golongan?.batasAtas ??
      pegawai.golonganRef?.batasAtas ??
      null,
    koefisienTahunan: pegawai.jenjangJabatan?.koefisienTahunan,
  });
  const nilaiPakAwal = anchor?.nilaiPakAwal ?? null;
  const batasAtas = anchor?.targetAk ?? null;

  const sekarang = new Date();
  const tahunSekarang = sekarang.getFullYear();
  const bulanSekarang = sekarang.getMonth() + 1; // 1-12

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={pegawai.namaLengkap} />
      <DetailHero
        backHref={`/kenaikan-pangkat/pegawai/${id}`}
        backLabel="Detail Pegawai"
        title={pegawai.namaLengkap}
        subtitle={pegawai.unitKerja.name}
        theme={resolveHeroTheme(
          pegawai.jabatan,
          pegawai.jenisJabatan,
          pegawai.jenjangJabatan?.nama
        )}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Simulasi Skenario Proyeksi</CardTitle>
        </CardHeader>
        <CardContent>
          <SkenarioSimulasi
            pegawaiId={id}
            namaLengkap={pegawai.namaLengkap}
            koefisienTahunan={
              anchor?.koefisienTahunan ?? null
            }
            nilaiPakAwal={nilaiPakAwal}
            batasAtas={batasAtas}
            tahunSekarang={tahunSekarang}
            bulanSekarang={bulanSekarang}
            predikatOptions={predikat}
            akBulananData={akBulananRows}
            periodes={periodeRows.map((r) => ({
              tahun: r.tahun,
              bulan: r.tanggalEfektif.getMonth() + 1,
              nama: r.nama,
            }))}
            savedScenarios={savedScenarios.map((s) => ({
              id: s.id,
              nama: s.nama,
              jenis: s.jenis,
              tahunMulai: s.tahunMulai,
              bulanMulai: s.bulanMulai,
              predikatAsumsiId: s.predikatAsumsiId,
              predikatAsumsiNama: s.predikatAsumsi?.nama ?? null,
              catatan: s.catatan,
              details: s.details.map((d) => ({
                tahun: d.tahun,
                bulan: d.bulan,
                predikatSkpId: d.predikatSkpId,
                akManual: d.akManual,
              })),
            }))}
            namaBulan={NAMA_BULAN}
          />
        </CardContent>
      </Card>
    </div>
  );
}
