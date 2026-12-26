"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Network,
  ListTree,
  Info,
  AlertTriangle,
  Search,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { Input } from "@/presentation/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/presentation/components/ui/tabs";
import { SelectInput } from "@/presentation/components/forms/inputs";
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
import { PanelDetail, PilihBaris, type Terpilih } from "./panel-detail";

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

function DaftarNode({
  node,
  terpilihId,
  onPilih,
  terbuka = false,
  atensi = [],
}: {
  node: PohonNode;
  terpilihId: string | null;
  onPilih: (node: PohonNode) => void;
  /** Buka semua cabang (mis. saat hasil pencarian). */
  terbuka?: boolean;
  /** Hanya node SATKER — penanda yang perlu ditindaklanjuti. */
  atensi?: string[];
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
      <details open={isSatker || terbuka} className="menara-disclosure">
        <summary
          id={isSatker ? `unit-${satkerId}` : undefined}
          onClick={() => onPilih(node)}
          className={`scroll-mt-24 list-none cursor-pointer rounded-md px-2.5 py-2 text-sm transition-colors duration-fast ease-out [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary target:ring-2 target:ring-brand-accent/40 ${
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
          {atensi.map((teks) => (
            <StatusBadge key={teks} variant="pending" className="ml-2 align-middle">
              {teks}
            </StatusBadge>
          ))}
        </summary>
        {node.anak.length > 0 && (
          <ul className="ml-3 border-l border-border pl-2">
            {node.anak.map((anak) => (
              <DaftarNode
                key={anak.id}
                node={anak}
                terpilihId={terpilihId}
                onPilih={onPilih}
                terbuka={terbuka}
              />
            ))}
          </ul>
        )}
      </details>
    </li>
  );
}

/** Hal yang perlu ditindaklanjuti pada satu satker; kosong berarti aman. */
function atensiSatker(
  node: PohonNode,
  satkerMeta: PohonUnitKerjaResult["satkerMeta"]
): string[] {
  const atensi: string[] = [];
  const kosong = node.kekuranganFormasi ?? 0;
  if (kosong > 0) atensi.push(`${kosong} kursi kosong`);
  const luar = node.anak
    .filter((anak) => anak.kind === "LUAR_FORMASI")
    .reduce((sum, anak) => sum + anak.jumlahPegawai, 0);
  if (luar > 0) atensi.push(`${luar} luar formasi`);
  if (satkerMeta[node.id.slice("satker:".length)]?.drift) atensi.push("Kepala tidak sesuai");
  return atensi;
}

/**
 * Subtree yang memuat kata kunci (label, keterangan, atau NIP) beserta
 * leluhurnya; node yang cocok membawa seluruh anaknya. `null` bila tak ada.
 */
function saringPohon(node: PohonNode, kunci: string): PohonNode | null {
  const cocok = [node.label, node.keterangan, node.nip].some((teks) =>
    teks?.toLowerCase().includes(kunci)
  );
  if (cocok) return node;
  const anak = node.anak
    .map((n) => saringPohon(n, kunci))
    .filter((n): n is PohonNode => n !== null);
  return anak.length > 0 ? { ...node, anak } : null;
}

/**
 * Struktur satker → pita → formasi → pegawai dalam satu kartu dengan dua
 * tampilan bergantian. Daftar `<details>` adalah representasi utama (keyboard,
 * screen reader, dan target anchor deep link `/unit-kerja#unit-<id>`); bagan
 * ECharts untuk eksplorasi visual dengan mouse (zoom/pan, mekar per cabang).
 */
export function PohonUnitKerjaView({ hasil }: { hasil: PohonUnitKerjaResult }) {
  const router = useRouter();
  const [warna, setWarna] = useState<WarnaKind | null>(null);
  const [terpilih, setTerpilih] = useState<Terpilih | null>(null);
  const [tampilan, setTampilan] = useState("daftar");
  const [cari, setCari] = useState("");
  const [hanyaAtensi, setHanyaAtensi] = useState(false);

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

  const atensiPerSatker = useMemo(
    () => new Map(hasil.pohon.map((node) => [node.id, atensiSatker(node, hasil.satkerMeta)])),
    [hasil]
  );
  const jumlahAtensi = hasil.pohon.filter(
    (node) => (atensiPerSatker.get(node.id)?.length ?? 0) > 0
  ).length;

  const kunci = cari.trim().toLowerCase();
  const pohonTampil = useMemo(
    () =>
      hasil.pohon
        .filter((node) => !hanyaAtensi || (atensiPerSatker.get(node.id)?.length ?? 0) > 0)
        .map((node) => (kunci ? saringPohon(node, kunci) : node))
        .filter((node): node is PohonNode => node !== null),
    [hasil, hanyaAtensi, atensiPerSatker, kunci]
  );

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
          // Ruang untuk label akar (di kiri) dan daun (di kanan) agar tidak terpotong.
          left: 120,
          right: 200,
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

  const pilihTahun =
    hasil.tahunTersedia.length > 1 ? (
      <SelectInput
        aria-label="Tahun ABK"
        value={String(hasil.tahun)}
        onChange={(e) => router.push(`/unit-kerja?tahun=${e.target.value}`)}
        className="h-9 min-h-9 w-24"
      >
        {hasil.tahunTersedia.map((t) => (
          <option key={t} value={String(t)}>
            {t}
          </option>
        ))}
      </SelectInput>
    ) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Tabs value={tampilan} onValueChange={setTampilan} className="min-w-0">
        <SectionCard
          title={tampilan === "bagan" ? "Bagan organisasi" : "Daftar unit kerja"}
          description={
            tampilan === "bagan"
              ? "Klik node untuk memekarkan cabang dan membuka detail. Gulir untuk zoom dan geser."
              : "Struktur satker → pita jabatan → formasi → pegawai."
          }
          icon={tampilan === "bagan" ? <Network /> : <ListTree />}
          noPadding
          action={
            <div className="flex flex-wrap items-center gap-2">
              {pilihTahun}
              <TabsList aria-label="Tampilan unit kerja">
                <TabsTrigger value="daftar" className="gap-1.5">
                  <ListTree aria-hidden className="size-4" />
                  Daftar
                </TabsTrigger>
                <TabsTrigger value="bagan" className="gap-1.5">
                  <Network aria-hidden className="size-4" />
                  Bagan
                </TabsTrigger>
              </TabsList>
            </div>
          }
        >
          <TabsContent value="daftar" className="mt-0 px-4 pb-4 sm:px-6 sm:pb-6">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <div className="relative min-w-0 flex-1 basis-56">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  aria-label="Cari pegawai, formasi, atau satker"
                  placeholder="Cari pegawai, NIP, formasi, atau satker…"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant={hanyaAtensi ? "default" : "outline"}
                aria-pressed={hanyaAtensi}
                onClick={() => setHanyaAtensi((v) => !v)}
                disabled={jumlahAtensi === 0 && !hanyaAtensi}
              >
                <AlertTriangle aria-hidden />
                Perlu perhatian ({jumlahAtensi})
              </Button>
            </div>
            {pohonTampil.length === 0 ? (
              <p role="status" className="py-6 text-center text-sm text-muted-foreground">
                Tidak ada unit, formasi, atau pegawai yang cocok.
              </p>
            ) : (
              // Remount saat kata kunci berubah agar cabang yang cocok terbuka.
              <ul key={kunci} className="space-y-1">
                {pohonTampil.map((node) => (
                  <DaftarNode
                    key={node.id}
                    node={node}
                    terpilihId={terpilihId}
                    onPilih={(n) => setTerpilih({ node: n })}
                    terbuka={kunci !== ""}
                    atensi={atensiPerSatker.get(node.id) ?? []}
                  />
                ))}
              </ul>
            )}
            {!kunci && !hanyaAtensi && hasil.unitTanpaData.length > 0 && (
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
          </TabsContent>

          <TabsContent value="bagan" className="mt-0">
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
          </TabsContent>
        </SectionCard>
      </Tabs>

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
