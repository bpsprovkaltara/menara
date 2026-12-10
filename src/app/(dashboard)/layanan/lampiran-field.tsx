"use client";

import { useId, useRef, useState } from "react";
import { UploadCloud, X } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { cn } from "@/presentation/lib/utils";
import { TEKS_BATAS_LAMPIRAN, TEKS_LAMPIRAN_ORANG_LAIN, fmtUkuran } from "@/shared/constants/layanan";
import { ACCEPT_LAMPIRAN, BIDANG_LAMPIRAN, MIME_LAMPIRAN, periksaUkuranDanJumlah } from "@/shared/utils/lampiran";
import { BarisBerkas } from "./baris-berkas";

/** Galat batas lampiran di sisi klien; tipe dari isi tetap diperiksa server. */
export function galatLampiranKlien(berkas: readonly File[]): string | null {
  return periksaUkuranDanJumlah(berkas.map((f) => ({ ukuran: f.size })))?.pesan ?? null;
}

/** Bangun badan multipart: bidang teks plus `lampiran` berulang (spec lampiran §5). */
export function formPesan(bidang: Record<string, string>, berkas: readonly File[]): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(bidang)) fd.append(k, v);
  for (const f of berkas) fd.append(BIDANG_LAMPIRAN, f);
  return fd;
}

const EKSTENSI_BOLEH = ["pdf", "jpg", "jpeg", "png", "docx"];

/** Penyaring awal demi pengalaman pakai; server tetap memutuskan dari isi berkas. */
function tipeBolehDipilih(f: File): boolean {
  const ext = f.name.slice(f.name.lastIndexOf(".") + 1).toLowerCase();
  return (MIME_LAMPIRAN as readonly string[]).includes(f.type) || EKSTENSI_BOLEH.includes(ext);
}

const kunci = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

/**
 * Pemilih lampiran tiket: klik atau seret berkas, daftar sebelum kirim dengan
 * nama, tipe, ukuran, dan tombol hapus. Pilihan berikutnya menambah, tidak
 * menimpa. Remount lewat `key` dari induk untuk mengosongkan setelah terkirim.
 */
export function LampiranField({
  berkas,
  onChange,
  disabled,
}: {
  berkas: readonly File[];
  onChange: (berkas: File[]) => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [seret, setSeret] = useState(false);
  const [ditolak, setDitolak] = useState<string | null>(null);
  const total = berkas.reduce((n, f) => n + f.size, 0);
  const galat = ditolak ?? galatLampiranKlien(berkas);

  function tambah(baru: FileList | null) {
    if (!baru || baru.length === 0) return;
    const sudah = new Set(berkas.map(kunci));
    const diterima: File[] = [];
    let tolak = 0;
    for (const f of Array.from(baru)) {
      if (!tipeBolehDipilih(f)) tolak++;
      else if (!sudah.has(kunci(f))) {
        sudah.add(kunci(f));
        diterima.push(f);
      }
    }
    setDitolak(tolak > 0 ? `${tolak} berkas dilewati: hanya PDF, JPEG, PNG, atau DOCX.` : null);
    if (diterima.length > 0) onChange([...berkas, ...diterima]);
    // Agar berkas yang sama bisa dipilih ulang setelah dihapus.
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-2">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setSeret(true);
        }}
        onDragLeave={() => setSeret(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSeret(false);
          if (!disabled) tambah(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong bg-surface-raised px-4 py-5 text-center transition-colors",
          "hover:bg-surface-sunken focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
          seret && "border-primary bg-primary/5",
          disabled && "cursor-not-allowed opacity-60",
          galat && "border-feedback-danger bg-feedback-danger-bg",
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={ACCEPT_LAMPIRAN}
          disabled={disabled}
          className="sr-only"
          aria-describedby={`${inputId}-bantuan`}
          onChange={(e) => tambah(e.target.files)}
        />
        <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UploadCloud className="size-5" />
        </span>
        <span className="text-sm font-semibold text-foreground">
          Lampiran (opsional): <span className="text-primary">pilih berkas</span> atau seret ke sini
        </span>
        <span id={`${inputId}-bantuan`} className="text-xs text-muted-foreground">
          {TEKS_BATAS_LAMPIRAN}
        </span>
      </label>
      {berkas.length > 0 && (
        <ul className="grid list-none gap-2 p-0" aria-label="Berkas terpilih">
          {berkas.map((f) => (
            <li key={kunci(f)}>
              <BarisBerkas
                nama={f.name}
                mime={f.type}
                ukuran={f.size}
                aksi={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={disabled}
                    aria-label={`Hapus ${f.name}`}
                    onClick={() => {
                      setDitolak(null);
                      onChange(berkas.filter((x) => x !== f));
                    }}
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {berkas.length > 0 && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {berkas.length} berkas · total {fmtUkuran(total)}
        </p>
      )}
      {galat && (
        <p role="alert" className="text-xs font-medium text-feedback-danger">
          {galat}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{TEKS_LAMPIRAN_ORANG_LAIN}</p>
    </div>
  );
}
