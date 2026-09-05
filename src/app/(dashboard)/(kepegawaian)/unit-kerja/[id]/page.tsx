import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Building2, Crown, Users } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { requirePageRole } from "@/shared/lib/authz";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveListPegawaiUseCase } from "@/application/composition/pegawai";
import {
  resolveGetUnitKerjaUseCase,
  resolveListUnitKerjaUseCase,
} from "@/application/composition/unit-kerja";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { AppRole, StatusPegawai } from "@/generated/prisma/enums";
import { DetailHero } from "@/presentation/components/ui/detail-hero";
import { SectionCard } from "@bpsprovkaltara/design-system";
import { SetBreadcrumbLabel } from "@/presentation/components/layout/set-breadcrumb-label";
import {
  JENIS_JABATAN_LABELS,
  JENIS_SATKER_LABELS,
} from "@/shared/constants";
import { ringkasKepemimpinanUnit } from "@/shared/lib/kepemimpinan-unit";
import { isErr } from "@/shared-kernel/result";

type Params = { params: Promise<{ id: string }> };

/**
 * Profil satu unit kerja: identitas, kepemimpinan, komposisi pegawai, dan
 * ringkasan ABK. Seluruhnya read-only — halaman ini menjawab "seperti apa unit
 * ini", bukan tempat mengubah data. Penetapan kepala satker sengaja hanya ada
 * di Peta Jabatan, tempat penugasan yang menjadi dasarnya terlihat.
 */
export default async function UnitKerjaDetailPage({ params }: Params) {
  await requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

  const { id } = await params;
  const hasil = await resolveGetUnitKerjaUseCase().execute(id);
  if (isErr(hasil)) notFound();
  const unit = hasil.value;

  const tahunIni = new Date().getFullYear();

  const [pegawaiResult, subUnitResult, kepemimpinanMap, rekap] =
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
        },
      ]),
      resolveRekapSelisihUseCase().execute({ satkerId: unit.id, tahun: tahunIni }),
    ]);
  const pegawai = unwrap(pegawaiResult).data;
  const subUnit = unwrap(subUnitResult).data;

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
        subtitle={[unit.kodeBps ?? unit.code, unit.kodeOrg]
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
        description="Kepala satker menentukan data apa yang dapat dilihat role KEPALA untuk unit ini."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`/perencanaan/peta-jabatan?satkerId=${unit.id}`}>
              Kelola di Peta Jabatan
            </Link>
          </Button>
        }
      >
        <KepemimpinanBody pimpinan={pimpinan} />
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

      {subUnit.length > 0 && (
        <SectionCard
          title="Sub-unit"
          description={`${subUnit.length} unit berada di bawah unit ini.`}
        >
          <Table className="table-polished">
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Kode</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subUnit.map((anak) => (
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
        </SectionCard>
      )}
    </div>
  );
}

/**
 * Tiga keadaan yang masing-masing perlu penjelasan sendiri: satker belum punya
 * formasi jabatan kepala, formasi ada tapi kosong, dan kepala tercatat yang
 * sudah tidak cocok dengan pengisi. Menyamakan ketiganya jadi "—"
 * menyembunyikan justru kondisi yang berkonsekuensi akses.
 */
function KepemimpinanBody({
  pimpinan,
}: {
  pimpinan: {
    namaKepala: string | null;
    namaSlot: string | null;
    pengisiSlot: Array<{ id: string; namaLengkap: string }>;
    drift: boolean;
  } | null;
}) {
  if (!pimpinan) {
    return (
      <p className="text-sm text-muted-foreground">
        Data kepemimpinan tidak dapat dimuat.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Kepala satker</dt>
          <dd className="mt-1 text-sm font-medium text-content-primary">
            {pimpinan.namaKepala ?? (
              <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Jabatan kepala</dt>
          <dd className="mt-1 text-sm text-content-primary">
            {pimpinan.namaSlot ?? (
              <StatusBadge variant="outline">Belum ada</StatusBadge>
            )}
          </dd>
        </div>
      </dl>

      {pimpinan.namaSlot === null && (
        <p className="text-sm text-muted-foreground">
          Satker ini belum punya formasi jabatan kepala. Tambahkan formasi
          &ldquo;Kepala BPS ...&rdquo; di Peta Jabatan; sebelum itu kepala satker
          tidak dapat ditetapkan.
        </p>
      )}

      {pimpinan.namaSlot !== null && pimpinan.pengisiSlot.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Jabatan kepala unit ini belum ada pengisinya. Buat penugasannya lebih
          dulu, lalu tetapkan kepala satker dari Peta Jabatan.
        </p>
      )}

      {pimpinan.drift && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          <AlertDescription>
            Kepala satker yang tercatat bukan pengisi jabatan kepala saat ini
            {pimpinan.pengisiSlot.length > 0 &&
              ` (sekarang diisi ${pimpinan.pengisiSlot
                .map((p) => p.namaLengkap)
                .join(", ")})`}
            . Selama belum diperbarui, akses data satker ini masih mengikuti
            kepala yang lama.
          </AlertDescription>
        </Alert>
      )}
    </div>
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
