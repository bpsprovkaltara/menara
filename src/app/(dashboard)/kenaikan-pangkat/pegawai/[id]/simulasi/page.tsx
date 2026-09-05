import { notFound } from "next/navigation";
import { requirePageRole } from "@/shared/lib/authz";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveGetSimulasiSkenarioDataUseCase } from "@/application/composition/pak";
import { AppRole } from "@/generated/prisma/enums";
import { NAMA_BULAN } from "@/shared/utils/pak";
import { DetailHero } from "@/presentation/components/ui/detail-hero";
import { resolveHeroTheme } from "@/presentation/components/ui/detail-hero-theme";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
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

  const tahunSekarang = new Date().getFullYear();

  const data = unwrap(
    await resolveGetSimulasiSkenarioDataUseCase().execute({
      pegawaiId: id,
      tahunMulai: tahunSekarang - 2,
    })
  );
  const pegawai = data.header;
  // Pegawai terhapus/tidak ada → 404, bukan error boundary.
  if (!pegawai) notFound();

  const anchorRow = data.anchor;
  const penetapan = data.penetapanTerbaru;
  const predikat = data.predikat;
  const savedScenarios = data.savedSkenario;
  const akBulananRows = data.akBulanan;
  const periodeRows = data.periodeAktif;

  const anchor = resolvePakAnchor(penetapan, {
    targetAk:
      penetapan?.golongan?.batasAtas ??
      anchorRow?.golonganRef?.batasAtas ??
      null,
    koefisienTahunan: anchorRow?.jenjangJabatan?.koefisienTahunan,
  });
  const nilaiPakAwal = anchor?.nilaiPakAwal ?? null;
  const batasAtas = anchor?.targetAk ?? null;

  const sekarang = new Date();
  const bulanSekarang = sekarang.getMonth() + 1; // 1-12

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={pegawai.namaLengkap} />
      <DetailHero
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
              predikatAsumsiNama:
                predikat.find((p) => p.id === s.predikatAsumsiId)?.nama ??
                null,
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
