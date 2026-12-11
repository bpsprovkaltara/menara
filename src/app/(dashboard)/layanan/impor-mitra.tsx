"use client";
import { useId, useRef, useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { Checkbox } from "@/presentation/components/forms/inputs";
import { BATAS_SURAT_TUGAS as B } from "@/core/services/surat-tugas";

export interface MitraImpor {
  nama: string;
  posisi: string;
  sobatId: string | null;
}

type Keadaan =
  | { tahap: "diam" }
  | { tahap: "memuat" }
  | { tahap: "galat"; pesan: string }
  | { tahap: "siap"; rows: MitraImpor[]; dilewati: number };

/**
 * Impor mitra dari ekspor sistem mitra (spec surat tugas §7). Berkas hanya dikirim
 * ke route pratinjau dan tidak disimpan; yang masuk ke form hanya baris yang
 * dicentang, lalu divalidasi ulang server saat tiket dikirim atau disimpan.
 */
export function ImporMitra({
  sudahAda,
  sisa,
  onTambah,
  disabled,
}: {
  /** SOBAT ID mitra yang sudah ada di daftar; baris yang sama tidak ditawarkan lagi. */
  sudahAda: ReadonlySet<string>;
  /** Berapa orang lagi yang masih muat di surat. */
  sisa: number;
  onTambah: (baris: MitraImpor[]) => void;
  disabled?: boolean;
}) {
  const idBerkas = useId();
  const refBerkas = useRef<HTMLInputElement>(null);
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: "diam" });
  const [dipilih, setDipilih] = useState<ReadonlySet<number>>(new Set());

  const unggah = async (berkas: File) => {
    setKeadaan({ tahap: "memuat" });
    setDipilih(new Set());
    const fd = new FormData();
    fd.append("file", berkas);
    try {
      const res = await fetch("/api/v1/layanan/surat-tugas/mitra/pratinjau", { method: "POST", body: fd });
      const body = (await res.json().catch(() => null)) as
        | { data?: { rows: MitraImpor[]; dilewati: number }; error?: string }
        | null;
      if (!res.ok || !body?.data) {
        setKeadaan({ tahap: "galat", pesan: body?.error ?? "Berkas tidak dapat diproses." });
        return;
      }
      setKeadaan({ tahap: "siap", rows: body.data.rows, dilewati: body.data.dilewati });
    } catch {
      setKeadaan({ tahap: "galat", pesan: "Gagal menghubungi server. Coba lagi." });
    }
  };

  const tersedia =
    keadaan.tahap === "siap"
      ? keadaan.rows
          .map((r, i) => ({ r, i }))
          .filter(({ r }) => r.sobatId === null || !sudahAda.has(r.sobatId))
      : [];
  const terpilih = tersedia.filter(({ i }) => dipilih.has(i));
  const kelebihan = terpilih.length - sisa;

  const ubahPilihan = (i: number, centang: boolean) => {
    const baru = new Set(dipilih);
    if (centang) baru.add(i);
    else baru.delete(i);
    setDipilih(baru);
  };

  const tambah = () => {
    if (keadaan.tahap !== "siap" || kelebihan > 0 || terpilih.length === 0) return;
    onTambah(terpilih.map(({ r }) => r));
    setDipilih(new Set());
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Impor mitra dari ekspor sistem mitra</p>
      <div className="space-y-1">
        <label htmlFor={idBerkas} className="block text-xs font-medium">
          Berkas Excel (.xls atau .xlsx)
        </label>
        <p id={`${idBerkas}-bantuan`} className="text-xs text-muted-foreground">
          Hanya mitra berstatus “Diterima” yang ditampilkan; berkas tidak disimpan.
        </p>
        <input
          ref={refBerkas}
          id={idBerkas}
          type="file"
          accept=".xls,.xlsx"
          aria-describedby={`${idBerkas}-bantuan`}
          disabled={disabled || keadaan.tahap === "memuat"}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-sm"
          onChange={(e) => {
            const berkas = e.target.files?.[0];
            if (berkas) void unggah(berkas);
            // Berkas yang sama boleh dipilih lagi setelah diperbaiki.
            if (refBerkas.current) refBerkas.current.value = "";
          }}
        />
      </div>
      <div aria-live="polite">
        {keadaan.tahap === "memuat" && <p className="text-sm text-muted-foreground">Membaca berkas…</p>}
        {keadaan.tahap === "galat" && (
          <p role="alert" className="text-sm text-destructive">
            {keadaan.pesan}
          </p>
        )}
      </div>
      {keadaan.tahap === "siap" && (
        <fieldset className="space-y-2 rounded-md border border-border p-2">
          <legend className="px-1 text-sm font-medium">Mitra diterima</legend>
          <p className="text-xs text-muted-foreground">
            {keadaan.rows.length} mitra diterima
            {keadaan.dilewati > 0 && `, ${keadaan.dilewati} baris dilewati`}
            {keadaan.rows.length > tersedia.length && `, ${keadaan.rows.length - tersedia.length} sudah ada di daftar`}.
          </p>
          {tersedia.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada mitra yang bisa ditambahkan dari berkas ini.</p>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setDipilih(terpilih.length === tersedia.length ? new Set() : new Set(tersedia.map(({ i }) => i)))
                }
              >
                {terpilih.length === tersedia.length ? "Hapus semua pilihan" : "Pilih semua"}
              </Button>
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {tersedia.map(({ r, i }) => (
                  <li key={i}>
                    <Checkbox
                      checked={dipilih.has(i)}
                      onChange={(e) => ubahPilihan(i, e.target.checked)}
                      label={`${r.nama} · ${r.posisi}${r.sobatId ? ` · SOBAT ID ${r.sobatId}` : ""}`}
                    />
                  </li>
                ))}
              </ul>
              <div aria-live="polite">
                {kelebihan > 0 && (
                  <p className="text-xs text-destructive">
                    Surat paling banyak memuat {B.penerimaMaks} orang; kurangi {kelebihan} pilihan.
                  </p>
                )}
              </div>
              <Button type="button" size="sm" disabled={disabled || terpilih.length === 0 || kelebihan > 0} onClick={tambah}>
                Tambah yang dipilih ({terpilih.length})
              </Button>
            </>
          )}
        </fieldset>
      )}
    </div>
  );
}
