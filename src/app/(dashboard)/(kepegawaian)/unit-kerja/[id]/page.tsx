import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, Crown, Users } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveListPegawaiUseCase } from "@/application/composition/pegawai";
import {
  resolveGetUnitKerjaUseCase,
  resolveJabatanKabagUmumStore,
  resolveListUnitKerjaUseCase,
} from "@/application/composition/unit-kerja";
import { resolveListKatalogJabatanUseCase } from "@/application/composition/jabatan";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { StatusPegawai } from "@/generated/prisma/enums";
import { DetailHero } from "@/presentation/components/app/detail-hero";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import {
  JENIS_JABATAN_LABELS,
  JENIS_SATKER_LABELS,
} from "@/shared/constants";
import { ringkasKepemimpinanUnit } from "@/shared/lib/kepemimpinan-unit";
import { KepalaUnitPanel } from "./kepala-unit-panel";
import { JabatanKabagUmumPanel } from "./jabatan-kabag-umum-panel";
import { isErr } from "@/shared-kernel/result";

type Params = { params: Promise<{ id: string }> };

/**
 * Profil satu unit kerja: identitas, komposisi pegawai, ringkasan ABK, dan
 * pengelolaan jabatan kepala serta kepala unit. Halaman ini adalah tempat
 * mengelola kepemimpinan unit — panel kepala satker di Peta Jabatan
 * sengaja hanya-baca karena penetapannya berpindah ke sini.
 */
export default async function UnitKerjaDetailPage({ params }: Params) {
  await requirePageRole(HR_READ_ROLES);

  const { id } = await params;
  const hasil = await resolveGetUnitKerjaUseCase().execute(id);
  if (isErr(hasil)) notFound();
  const unit = hasil.value;

  const tahunIni = new Date().getFullYear();

  const [pegawaiResult, subUnitResult, kepemimpinanMap, rekap, katalogResult, kabagUmum] =
    await Promise.all([
      resolveListPegawaiUseCase().execute({
        unitKerjaId: unit.id,
        status: StatusPegawai.AKTIF,
      }),
      resolveListUnitKerjaUseCase().execute({ parentId: unit.id }),
      ringkasKepemimpinanUnit([
        {
          id: unit.id,
          kepalaId: unit.kepalaId,
          jabatanKepalaId: unit.jabatanKepalaId,
        },
      ]),
      resolveRekapSelisihUseCase().execute({ satkerId: unit.id, tahun: tahunIni }),
      resolveListKatalogJabatanUseCase().execute(),
      unit.jenisSatker === "PROVINSI"
        ? resolveJabatanKabagUmumStore().findUnitKerjaAktif(unit.id)
        : null,
    ]);
  const pegawai = unwrap(pegawaiResult).data;
  const subUnit = unwrap(subUnitResult).data;
  const opsiJabatanKepala = unwrap(katalogResult)
    .filter((j) => j.aktif && j.pimpinanUnit)
    .map((j) => ({ id: j.id, nama: j.nama }));
  const subSatker = subUnit;
  const katalogAktif = unwrap(katalogResult).filter((j) => j.aktif);
  const jabatanKabagUmumId = kabagUmum?.jabatanKabagUmumId ?? null;

  const pimpinan = kepemimpinanMap.get(unit.id) ?? null;
  const total = !isErr(rekap) ? rekap.value.total : null;

  const perJenisJabatan = hitungFrekuensi(
    pegawai.map((p) => JENIS_JABATAN_LABELS[p.jenisJabatan])
  );
  const perStatus = hitungFrekuensi(
    pegawai.map((p) => p.statusKepegawaian ?? "Tidak lengkap")
  );

  return (
    <div className="space-y-6">
      <SetBreadcrumbLabel label={unit.name} />

      <DetailHero
        title={unit.name}
        subtitle={[unit.kodeBps ?? unit.code, unit.kodeOrg, unit.wilayah]
          .filter(Boolean)
          .join(" · ")}
        icon={<Building2 className="h-6 w-6" aria-hidden />}
        badges={
          <>
            {unit.jenisSatker && (
              <StatusBadge variant="secondary">
                {JENIS_SATKER_LABELS[unit.jenisSatker]}
              </StatusBadge>
            )}
            <StatusBadge variant="outline">
              {pegawai.length} pegawai aktif
            </StatusBadge>
          </>
        }
      />

      <SectionCard
        title="Kepemimpinan"
        icon={<Crown className="h-4 w-4" aria-hidden />}
        description="Kepala unit menentukan data apa yang dapat dilihat role KEPALA untuk unit ini dan unit di bawahnya."
      >
        {pimpinan ? (
          <KepalaUnitPanel
            unitId={unit.id}
            unitNama={unit.name}
            wilayah={unit.wilayah}
            kepalaId={unit.kepalaId}
            namaKepala={pimpinan.namaKepala}
            jabatanKepalaId={unit.jabatanKepalaId}
            namaJabatanKepala={pimpinan.namaJabatanKepala}
            kotaPenetapan={unit.kotaPenetapan}
            calonKepala={pimpinan.calonKepala}
            alasanDrift={pimpinan.alasanDrift}
            opsiJabatanKepala={opsiJabatanKepala}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Data kepemimpinan tidak dapat dimuat.</p>
        )}
        {kabagUmum && (
          <div className="mt-4 border-t border-border pt-4">
            <JabatanKabagUmumPanel
              unitId={unit.id}
              jabatanKabagUmumId={jabatanKabagUmumId}
              namaJabatan={katalogAktif.find((j) => j.id === jabatanKabagUmumId)?.nama ?? null}
              opsi={katalogAktif.map((j) => ({ id: j.id, nama: j.nama }))}
            />
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Komposisi Pegawai"
        icon={<Users className="h-4 w-4" aria-hidden />}
        description={`${pegawai.length} pegawai aktif tercatat pada unit ini.`}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`/pegawai?unitKerjaId=${unit.id}`}>Lihat semua</Link>
          </Button>
        }
      >
        {pegawai.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada pegawai aktif yang tercatat pada unit ini.
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            <RincianList judul="Menurut jenis jabatan" rincian={perJenisJabatan} />
            <RincianList judul="Menurut status kepegawaian" rincian={perStatus} />
          </div>
        )}
      </SectionCard>

      <SectionCard
        title={`Ringkasan ABK ${tahunIni}`}
        description="Kebutuhan versus pegawai yang benar-benar terpetakan pada formasi unit ini."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`/perencanaan/peta-jabatan?satkerId=${unit.id}`}>
              Buka Peta Jabatan
            </Link>
          </Button>
        }
      >
        {total === null ? (
          <p role="alert" className="text-sm text-muted-foreground">
            Ringkasan ABK tidak dapat dimuat saat ini.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Angka label="Kebutuhan" nilai={total.kebutuhan} />
            <Angka label="Terpetakan" nilai={total.terpetakanFormasi} />
            <Angka label="Belum terpetakan" nilai={total.belumTerpetakan} />
            <Angka
              label="Selisih"
              nilai={total.selisihAktual}
              nada={
                total.selisihAktual < 0
                  ? "kurang"
                  : total.selisihAktual > 0
                    ? "lebih"
                    : "pas"
              }
            />
          </dl>
        )}
      </SectionCard>

      {subSatker.length > 0 && (
        <SectionCard
          title="Satker di Bawahnya"
          description={`${subSatker.length} satker berada di bawah unit ini.`}
        >
          <UnitTable rows={subSatker} />
        </SectionCard>
      )}

    </div>
  );
}

function UnitTable({
  rows,
}: {
  rows: Array<{ id: string; name: string; code: string }>;
}) {
  return (
    <Table className="table-polished">
      <TableHeader>
        <TableRow>
          <TableHead>Nama</TableHead>
          <TableHead>Kode</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((anak) => (
          <TableRow key={anak.id}>
            <TableCell>
              <Link
                href={`/unit-kerja/${anak.id}`}
                className="font-medium text-content-primary hover:text-primary hover:underline"
              >
                {anak.name}
              </Link>
            </TableCell>
            <TableCell className="font-mono text-xs text-muted-foreground">
              {anak.code}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function RincianList({
  judul,
  rincian,
}: {
  judul: string;
  rincian: Array<[string, number]>;
}) {
  return (
    <div>
      <h3 className="text-xs font-medium text-muted-foreground">{judul}</h3>
      <dl className="mt-2 space-y-1.5">
        {rincian.map(([label, jumlah]) => (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-content-primary">{label}</dt>
            <dd className="text-sm font-medium tabular-nums">{jumlah}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Angka({
  label,
  nilai,
  nada,
}: {
  label: string;
  nilai: number;
  nada?: "kurang" | "lebih" | "pas";
}) {
  const warna =
    nada === "kurang"
      ? "text-destructive"
      : nada === "lebih"
        ? "text-warning"
        : nada === "pas"
          ? "text-success"
          : "text-content-primary";
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-2xl font-semibold tabular-nums ${warna}`}>
        {nilai}
      </dd>
    </div>
  );
}

/** Hitung frekuensi label, terurut dari yang terbanyak. */
function hitungFrekuensi(labels: string[]): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const label of labels) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}
