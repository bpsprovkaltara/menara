"use client";

import { useState } from "react";
import { Copy, X } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Checkbox } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/presentation/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/presentation/components/ui/radio-group";
import { toast } from "@/presentation/hooks/use-toast";
import { tulisClipboard } from "@/presentation/lib/salin-clipboard";
import {
  KOLOM_SALIN,
  KOLOM_SALIN_BAWAAN,
  susunSalinan,
  type BentukSalin,
  type KolomSalin,
  type OpsiSalin,
} from "@/presentation/lib/salin-pegawai";
import { kosongkanPilihan, lepasPegawai, usePegawaiTerpilih } from "./pegawai-terpilih";

/** Pilihan kolom & bentuk diingat per browser (bukan data pegawai). */
const KUNCI_OPSI = "menara:salin-pegawai:opsi";
const OPSI_BAWAAN: OpsiSalin = { kolom: KOLOM_SALIN_BAWAAN, bentuk: "tabel", nomor: true, judul: true };

function bacaOpsi(): OpsiSalin {
  try {
    const raw = JSON.parse(localStorage.getItem(KUNCI_OPSI) ?? "null") as Partial<OpsiSalin> | null;
    if (!raw) return OPSI_BAWAAN;
    const valid = new Set<string>(KOLOM_SALIN.map((k) => k.key));
    const kolom = Array.isArray(raw.kolom)
      ? raw.kolom.filter((k): k is KolomSalin => valid.has(k))
      : OPSI_BAWAAN.kolom;
    return {
      kolom: kolom.length ? kolom : OPSI_BAWAAN.kolom,
      bentuk: raw.bentuk === "daftar" ? "daftar" : "tabel",
      nomor: raw.nomor !== false,
      judul: raw.judul !== false,
    };
  } catch {
    return OPSI_BAWAAN;
  }
}

/**
 * Bilah melayang saat ada pegawai terpilih: jumlah, Salin (popover pilih
 * kolom), dan Kosongkan. Spacer menjaga baris terakhir/pagination tak tertutup.
 */
export function PegawaiSalinBar() {
  const terpilih = usePegawaiTerpilih();
  const [buka, setBuka] = useState(false);
  if (terpilih.length === 0) return null;

  return (
    <>
      <div aria-hidden className="h-16" />
      <div className="fixed inset-x-0 bottom-4 z-sticky flex justify-center px-4">
        <div className="flex items-center gap-2 rounded-full border border-border-default bg-surface-raised py-1.5 pl-4 pr-1.5 shadow-elevation-4">
          <span role="status" className="text-sm font-medium tabular-nums">
            {terpilih.length} pegawai dipilih
          </span>
          <Popover open={buka} onOpenChange={setBuka}>
            <PopoverTrigger asChild>
              <Button type="button" size="sm" className="rounded-full">
                <Copy aria-hidden />
                Salin…
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="center" sideOffset={10} className="w-80 space-y-4">
              <PanelSalin onSelesai={() => setBuka(false)} />
            </PopoverContent>
          </Popover>
          <Button type="button" size="sm" variant="ghost" className="rounded-full" onClick={kosongkanPilihan}>
            Kosongkan
          </Button>
        </div>
      </div>
    </>
  );
}

function PanelSalin({ onSelesai }: { onSelesai: () => void }) {
  const terpilih = usePegawaiTerpilih();
  const [opsi, setOpsi] = useState<OpsiSalin>(bacaOpsi);
  const ubah = (patch: Partial<OpsiSalin>) => setOpsi((o) => ({ ...o, ...patch }));
  const tandaiKolom = (k: KolomSalin, on: boolean) =>
    ubah({ kolom: on ? [...opsi.kolom, k] : opsi.kolom.filter((x) => x !== k) });

  async function salin() {
    const hasil = susunSalinan(terpilih, opsi);
    if (!hasil) return;
    try {
      await tulisClipboard(hasil);
      localStorage.setItem(KUNCI_OPSI, JSON.stringify(opsi));
      toast({
        title: `${terpilih.length} pegawai disalin`,
        description: "Tempel (Ctrl+V) ke Word, Google Docs, atau spreadsheet.",
      });
      onSelesai();
    } catch {
      toast({ variant: "destructive", title: "Gagal menyalin", description: "Browser menolak akses clipboard. Coba lagi." });
    }
  }

  return (
    <>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Kolom yang disalin</legend>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          {KOLOM_SALIN.map((k) => (
            <Checkbox
              key={k.key}
              label={k.label}
              checked={opsi.kolom.includes(k.key)}
              onChange={(e) => tandaiKolom(k.key, e.target.checked)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Bentuk</legend>
        <RadioGroup value={opsi.bentuk} onValueChange={(v) => ubah({ bentuk: v as BentukSalin })}>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="salin-bentuk-tabel" value="tabel" />
            <Label htmlFor="salin-bentuk-tabel" className="text-sm font-normal">Tabel (Word, Docs, Excel)</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="salin-bentuk-daftar" value="daftar" />
            <Label htmlFor="salin-bentuk-daftar" className="text-sm font-normal">Daftar per baris</Label>
          </div>
        </RadioGroup>
        <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
          <Checkbox label="Nomor urut" checked={opsi.nomor} onChange={(e) => ubah({ nomor: e.target.checked })} />
          {opsi.bentuk === "tabel" ? (
            <Checkbox label="Baris judul" checked={opsi.judul} onChange={(e) => ubah({ judul: e.target.checked })} />
          ) : null}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <p className="text-sm font-semibold">Terpilih ({terpilih.length})</p>
        <ul className="max-h-36 space-y-0.5 overflow-y-auto rounded-md border border-border-subtle p-1">
          {terpilih.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded px-1.5 py-0.5 text-sm hover:bg-surface-sunken">
              <span className="min-w-0 truncate">{p.nama}</span>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={`Lepas ${p.nama}`}
                onClick={() => lepasPegawai([p.id])}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <Button type="button" className="w-full" disabled={opsi.kolom.length === 0} onClick={salin}>
        <Copy aria-hidden />
        Salin {terpilih.length} pegawai
      </Button>
    </>
  );
}
