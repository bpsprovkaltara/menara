"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ListTree, Info, AlertTriangle, Search } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { Input } from "@/presentation/components/ui/input";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import type {
  PohonNode,
  PohonUnitKerjaResult,
} from "@/core/use-cases/unit-kerja/PohonUnitKerja";
import { PanelDetail, PilihBaris, type Terpilih } from "./panel-detail";

// Warna titik per jenis node (satu sumber: token --chart-1..5).
type WarnaKindKeys = "SATKER" | "PITA" | "FORMASI" | "PEGAWAI" | "LUAR_FORMASI";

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
 * Struktur satker → pita → formasi → pegawai sebagai daftar `<details>`
 * bertingkat (keyboard, screen reader, dan target anchor deep link
 * `/unit-kerja#unit-<id>`).
 */
export function PohonUnitKerjaView({ hasil }: { hasil: PohonUnitKerjaResult }) {
  const router = useRouter();
  const [terpilih, setTerpilih] = useState<Terpilih | null>(null);
  const [cari, setCari] = useState("");
  const [hanyaAtensi, setHanyaAtensi] = useState(false);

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
      <div className="min-w-0">
        <SectionCard
          title="Daftar unit kerja"
          description="Struktur satker → pita jabatan → formasi → pegawai."
          icon={<ListTree />}
          noPadding
          action={pilihTahun}
        >
          <div className="px-4 pb-4 sm:px-6 sm:pb-6">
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
