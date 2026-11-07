"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Network,
  ListTree,
  Info,
  User,
  Building2,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  EChart,
  hslUntukECharts,
  readChartColorVar,
  type EChartOption,
} from "@/presentation/components/charts/echart";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import type {
  PohonNode,
  PohonUnitKerjaResult,
} from "@/core/use-cases/unit-kerja/PohonUnitKerja";

type UnitTanpaData = PohonUnitKerjaResult["unitTanpaData"][number];

type Terpilih = { node: PohonNode } | { unit: UnitTanpaData };

interface WarnaKind {
  SATKER: string;
  PITA: string;
  FORMASI: string;
  PEGAWAI: string;
  LUAR_FORMASI: string;
}

/** Datum seri tree ECharts — `id` custom dibawa agar `onNodeClick` bisa memakainya. */
interface DatumTree {
  id: string;
  name: string;
  children?: DatumTree[];
  itemStyle: { color: string };
}

/**
 * Sebab seorang pegawai belum terpetakan. Ditulis dari sudut pandang apa yang
 * harus dikerjakan operator, dan jujur soal apa yang sebenarnya belum ada:
 * baris penugasannya, bukan jabatannya.
 */
const KETERANGAN_ALASAN: Record<string, string> = {
  ADA_KURSI_KOSONG:
    "Ada formasi yang cocok di satker ini dan masih kosong — tinggal dibuatkan penugasannya lewat Peta Jabatan.",
  TANPA_KURSI_KOSONG:
    "Formasi yang cocok di satker ini sudah terisi semua, atau belum ada sama sekali. Butuh formasi baru, bukan penempatan.",
  JABATAN_TIDAK_DIKENAL:
    "Teks jabatan pegawai ini belum tertaut ke katalog jabatan — biasanya karena isinya keterangan umum seperti \"Staf\". Jabatan sebenarnya perlu ditetapkan lebih dulu.",
};

const KETERANGAN_LUAR_FORMASI: Record<string, string> = {
  "Belum terpetakan":
    "Pegawai aktif yang belum punya baris penugasan ke formasi mana pun di satker ini. Jabatannya bisa saja sudah tercatat — yang belum ada adalah penugasannya.",
  Konflik:
    "Penugasan pegawai ini bertabrakan dengan formasi satker lain; sumber konflik tercantum di Peta Jabatan.",
  "Tugas belajar":
    "Pegawai sedang tugas belajar sehingga tidak ditempatkan pada formasi.",
  "Status tidak lengkap":
    "Data kepegawaian belum lengkap sehingga belum bisa dipetakan.",
};

// Warna node pada bagan DAN titik pada daftar — dua view berbagi satu kosakata
// (satu sumber: token --chart-1..5). Bagan memakai triplet HSL mentah (parser
// zrender hanya terima sintaks koma), daftar memakai var CSS yang sama.
type WarnaKindKeys = keyof WarnaKind;

const WARNA_DOT: Record<WarnaKindKeys, string> = {
  SATKER: "bg-[hsl(var(--chart-1))]",
  PITA: "bg-[hsl(var(--chart-5))]",
  FORMASI: "bg-[hsl(var(--chart-3))]",
  PEGAWAI: "bg-[hsl(var(--chart-2))]",
  LUAR_FORMASI: "bg-[hsl(var(--chart-4))]",
};

const LEGENDA: ReadonlyArray<{ label: string; kelas: string }> = [
  { label: "Satker", kelas: WARNA_DOT.SATKER },
  { label: "Pita jabatan", kelas: WARNA_DOT.PITA },
  { label: "Formasi", kelas: WARNA_DOT.FORMASI },
  { label: "Pegawai", kelas: WARNA_DOT.PEGAWAI },
  { label: "Luar formasi", kelas: WARNA_DOT.LUAR_FORMASI },
];

function keDatum(node: PohonNode, warna: WarnaKind): DatumTree {
  return {
    id: node.id,
    name: node.label,
    ...(node.anak.length > 0
      ? { children: node.anak.map((anak) => keDatum(anak, warna)) }
      : {}),
    itemStyle: { color: warna[node.kind as keyof WarnaKind] ?? warna.SATKER },
  };
}

function Titik({ kelas }: { kelas: string }) {
  return <span className={`h-2 w-2 shrink-0 rounded-full ${kelas}`} aria-hidden />;
}

function PilihBaris({
  aktif,
  children,
  onClick,
}: {
  aktif: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`w-full rounded-md px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary ${
        aktif
          ? "bg-brand-primary/10 text-content-primary"
          : "text-content-secondary hover:bg-muted/60 hover:text-content-primary"
      }`}
    >
      {children}
    </button>
  );
}

function DaftarNode({
  node,
  terpilihId,
  onPilih,
}: {
  node: PohonNode;
  terpilihId: string | null;
  onPilih: (node: PohonNode) => void;
}) {
  const [satkerId, isSatker] = node.kind === "SATKER"
    ? [node.id.slice("satker:".length), true]
    : [null, false];

  if (node.kind === "PEGAWAI") {
    return (
      <li>
        <PilihBaris aktif={terpilihId === node.id} onClick={() => onPilih(node)}>
          <span className="inline-flex items-center gap-2">
            <Titik kelas={WARNA_DOT.PEGAWAI} />
            <span className="font-medium">{node.label}</span>
          </span>
          {node.keterangan && (
            <span className="block text-xs text-muted-foreground">
              {node.keterangan}
            </span>
          )}
        </PilihBaris>
      </li>
    );
  }

  return (
    <li>
      <details open={isSatker}>
        <summary
          id={isSatker ? `unit-${satkerId}` : undefined}
          onClick={() => onPilih(node)}
          className={`scroll-mt-24 list-none cursor-pointer rounded-md px-2.5 py-2 text-sm [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary target:ring-2 target:ring-brand-accent/40 ${
            terpilihId === node.id
              ? "bg-brand-primary/10 text-content-primary"
              : "text-content-primary hover:bg-muted/60"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Titik kelas={WARNA_DOT[node.kind as WarnaKindKeys] ?? WARNA_DOT.SATKER} />
            <span className="font-medium">{node.label}</span>
          </span>
          <span className="ml-2 text-xs text-muted-foreground">
            {node.jumlahPegawai} pegawai
          </span>
        </summary>
        {node.anak.length > 0 && (
          <ul className="ml-3 border-l border-border pl-2">
            {node.anak.map((anak) => (
              <DaftarNode
                key={anak.id}
                node={anak}
                terpilihId={terpilihId}
                onPilih={onPilih}
              />
            ))}
          </ul>
        )}
      </details>
    </li>
  );
}

function PanelDetail({
  terpilih,
  satkerMeta,
  onPilih,
}: {
  terpilih: Terpilih | null;
  satkerMeta: PohonUnitKerjaResult["satkerMeta"];
  onPilih: (node: PohonNode) => void;
}) {
  if (!terpilih) {
    return (
      <p className="text-sm text-muted-foreground">
        Pilih node pada daftar untuk melihat detail.
      </p>
    );
  }

  if ("unit" in terpilih) {
    const unit = terpilih.unit;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold text-content-primary">
            {unit.name}
          </h3>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Kode</dt>
            <dd className="text-content-primary">{unit.code}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Level</dt>
            <dd className="text-content-primary">{unit.level}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">
          Unit ini tidak punya pegawai aktif maupun kode BPS sehingga tidak
          muncul pada bagan organisasi.
        </p>
      </div>
    );
  }

  const node = terpilih.node;

  if (node.kind === "SATKER") {
    const unitKerjaId = node.id.slice("satker:".length);
    const meta = satkerMeta[unitKerjaId];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold text-content-primary">
            {node.label}
          </h3>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Kode satker</dt>
            <dd className="text-content-primary">{node.keterangan ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah pegawai</dt>
            <dd className="text-content-primary">{node.jumlahPegawai}</dd>
          </div>
        </dl>
        <dl className="space-y-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Kepala satker</dt>
            <dd className="text-content-primary">
              {meta?.kepalaNama ? (
                <span>{meta.kepalaNama}</span>
              ) : (
                <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jabatan kepala</dt>
            <dd className="text-content-primary">{meta?.namaSlot ?? "—"}</dd>
          </div>
        </dl>
        {meta?.drift && (
          <p className="flex items-start gap-1.5 text-xs text-content-secondary">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
            <span>
              Kepala tercatat bukan pengisi jabatan kepala saat ini.
            </span>
          </p>
        )}
        <div className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
          <Link
            href="/perencanaan/peta-jabatan"
            className="inline-flex items-center gap-1 text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            Kelola penetapan kepala di Peta Jabatan
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
          {meta && (
            <Link
              href={`/unit-kerja/${meta.unitKerjaId}`}
              className="inline-flex items-center gap-1 text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
            >
              Buka profil unit kerja
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (node.kind === "PITA") {
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-content-primary">
          {node.label}
        </h3>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah formasi</dt>
            <dd className="text-content-primary">{node.anak.length}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah pegawai</dt>
            <dd className="text-content-primary">{node.jumlahPegawai}</dd>
          </div>
        </dl>
      </div>
    );
  }

  if (node.kind === "FORMASI") {
    return (
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-content-primary">
          {node.label}
        </h3>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Pengisian</dt>
            <dd className="text-content-primary">{node.keterangan}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jumlah pegawai</dt>
            <dd className="text-content-primary">{node.jumlahPegawai}</dd>
          </div>
        </dl>
        {node.anak.length > 0 && (
          <div className="space-y-1 border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground">Pengisi</p>
            <ul className="space-y-1">
              {node.anak.map((anak) => (
                <li key={anak.id}>
                  <PilihBaris
                    aktif={false}
                    onClick={() => onPilih(anak)}
                  >
                    <span className="font-medium">{anak.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {anak.keterangan}
                    </span>
                  </PilihBaris>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (node.kind === "PEGAWAI") {
    const pegawaiId = node.id.split(":").at(-1) ?? "";
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-semibold text-content-primary">
            {node.label}
          </h3>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Jabatan</dt>
            <dd className="text-content-primary">{node.keterangan ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">NIP</dt>
            <dd className="font-mono text-content-primary">{node.nip ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Status pemetaan</dt>
            <dd>
              {node.statusPemetaan ? (
                <StatusBadge variant="outline">
                  {node.statusPemetaan.replaceAll("_", " ").toLowerCase()}
                </StatusBadge>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>
        {node.alasanBelumTerpetakan &&
          KETERANGAN_ALASAN[node.alasanBelumTerpetakan] && (
            <p className="rounded-lg bg-surface-sunken p-3 text-sm text-content-secondary">
              {KETERANGAN_ALASAN[node.alasanBelumTerpetakan]}
            </p>
          )}
        {node.alasanBelumTerpetakan === "ADA_KURSI_KOSONG" && (
          <Link
            href="/perencanaan/peta-jabatan"
            className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
          >
            Buka Peta Jabatan untuk menempatkan
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
        <Link
          href={`/pegawai/${pegawaiId}`}
          className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
        >
          Buka detail pegawai
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-content-primary">
        {node.label}
      </h3>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Jumlah pegawai</dt>
          <dd className="text-content-primary">{node.jumlahPegawai}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {KETERANGAN_LUAR_FORMASI[node.label] ??
          "Pegawai berada di luar formasi jabatan."}
      </p>
      {node.anak.length > 0 && (
        <ul className="space-y-1 border-t border-border pt-3">
          {node.anak.map((anak) => (
            <li key={anak.id}>
              <PilihBaris aktif={false} onClick={() => onPilih(anak)}>
                <span className="font-medium">{anak.label}</span>
                <span className="block text-xs text-muted-foreground">
                  {anak.keterangan}
                </span>
              </PilihBaris>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Struktur satker → pita → formasi → pegawai. Daftar `<details>` adalah
 * representasi utama (keyboard, screen reader, dan target anchor deep link
 * `/unit-kerja#unit-<id>`); bagan ECharts tersedia lewat toggle "Lihat bagan"
 * untuk eksplorasi visual dengan mouse (zoom/pan, mekar per cabang).
 */
export function PohonUnitKerjaView({ hasil }: { hasil: PohonUnitKerjaResult }) {
  const [warna, setWarna] = useState<WarnaKind | null>(null);
  const [terpilih, setTerpilih] = useState<Terpilih | null>(null);
  const [tampilkanBagan, setTampilkanBagan] = useState(false);

  useEffect(() => {
    // getComputedStyle butuh DOM (SSR-guard) — lihat top-skor-chart.tsx
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWarna({
      SATKER: hslUntukECharts(readChartColorVar("--chart-1")),
      PITA: hslUntukECharts(readChartColorVar("--chart-5")),
      FORMASI: hslUntukECharts(readChartColorVar("--chart-3")),
      PEGAWAI: hslUntukECharts(readChartColorVar("--chart-2")),
      LUAR_FORMASI: hslUntukECharts(readChartColorVar("--chart-4")),
    });
  }, []);

  const nodeById = useMemo(() => {
    const peta = new Map<string, PohonNode>();
    const kunjungi = (node: PohonNode) => {
      peta.set(node.id, node);
      node.anak.forEach(kunjungi);
    };
    hasil.pohon.forEach(kunjungi);
    return peta;
  }, [hasil]);

  const terpilihId = terpilih && "node" in terpilih ? terpilih.node.id : null;

  const option = useMemo<EChartOption | null>(() => {
    if (!warna) return null;
    const akar: DatumTree = {
      id: "akar",
      name: `Unit Kerja ${hasil.tahun}`,
      children: hasil.pohon.map((node) => keDatum(node, warna)),
      itemStyle: { color: warna.SATKER },
    };
    return {
      tooltip: { trigger: "item", triggerOn: "mousemove" },
      series: [
        {
          type: "tree",
          data: [akar],
          layout: "orthogonal",
          orient: "LR",
          initialTreeDepth: 1,
          roam: true,
          expandAndCollapse: true,
          symbolSize: 8,
          label: { position: "left", verticalAlign: "middle", align: "right" },
          leaves: { label: { position: "right", align: "left" } },
          emphasis: { focus: "descendant" },
          animationDuration: 400,
        },
      ],
    };
  }, [warna, hasil]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        {tampilkanBagan && (
          <SectionCard
            title="Bagan organisasi"
            description="Klik node untuk memekarkan cabang dan membuka detail. Gulir untuk zoom dan geser."
            icon={<Network />}
            noPadding
          >
            <div className="overflow-x-auto">
              {option ? (
                <EChart
                  option={option}
                  className="h-[560px] w-full min-w-[640px]"
                  ariaLabel={`Bagan organisasi: ${hasil.ringkasan.totalSatker} satker, ${hasil.ringkasan.totalFormasi} formasi, ${hasil.ringkasan.totalPegawai} pegawai`}
                  onNodeClick={(nodeId) => {
                    const node = nodeById.get(nodeId);
                    if (node) setTerpilih({ node });
                  }}
                />
              ) : (
                <div className="flex h-[560px] min-w-[640px] items-center justify-center text-sm text-muted-foreground">
                  Memuat bagan…
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-subtle px-4 py-3">
              {LEGENDA.map(({ label, kelas }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 text-xs text-content-secondary"
                >
                  <Titik kelas={kelas} />
                  {label}
                </span>
              ))}
            </div>
          </SectionCard>
        )}

        <SectionCard
          title="Daftar unit kerja"
          description="Struktur satker → pita jabatan → formasi → pegawai."
          icon={<ListTree />}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTampilkanBagan((v) => !v)}
            >
              <Network aria-hidden />
              {tampilkanBagan ? "Sembunyikan bagan" : "Lihat bagan"}
            </Button>
          }
        >
          <ul className="space-y-1">
            {hasil.pohon.map((node) => (
              <DaftarNode
                key={node.id}
                node={node}
                terpilihId={terpilihId}
                onPilih={(n) => setTerpilih({ node: n })}
              />
            ))}
          </ul>
          {hasil.unitTanpaData.length > 0 && (
            <div className="mt-4 border-t border-border pt-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Info className="h-3.5 w-3.5" aria-hidden />
                Tanpa pegawai dan tanpa kode BPS
              </h3>
              <ul className="space-y-1">
                {hasil.unitTanpaData.map((unit) => (
                  <li
                    key={unit.id}
                    id={`unit-${unit.id}`}
                    className="scroll-mt-24 rounded-md target:ring-2 target:ring-brand-accent/40"
                  >
                    <PilihBaris
                      aktif={Boolean(terpilih && "unit" in terpilih && terpilih.unit.id === unit.id)}
                      onClick={() => setTerpilih({ unit })}
                    >
                      <span className="font-medium">{unit.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {unit.code} · level {unit.level}
                      </span>
                    </PilihBaris>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <SectionCard title="Detail" description="Node yang dipilih">
          <PanelDetail
            terpilih={terpilih}
            satkerMeta={hasil.satkerMeta}
            onPilih={(n) => setTerpilih({ node: n })}
          />
        </SectionCard>
      </div>
    </div>
  );
}
