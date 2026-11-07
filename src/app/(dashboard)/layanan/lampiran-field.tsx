"use client";

import { FileUpload } from "@/presentation/components/ui/file-upload";
import { TEKS_BATAS_LAMPIRAN, TEKS_LAMPIRAN_ORANG_LAIN, fmtUkuran } from "@/shared/constants/layanan";
import { ACCEPT_LAMPIRAN, BIDANG_LAMPIRAN, periksaUkuranDanJumlah } from "@/shared/utils/lampiran";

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

/**
 * Pemilih lampiran tiket. Remount lewat `key` dari induk untuk mengosongkan
 * pilihan setelah terkirim.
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
  const total = berkas.reduce((n, f) => n + f.size, 0);
  return (
    <div className="space-y-1">
      <FileUpload
        multiple
        accept={ACCEPT_LAMPIRAN}
        disabled={disabled}
        label="Lampiran (opsional)"
        description={TEKS_BATAS_LAMPIRAN}
        error={galatLampiranKlien(berkas) ?? undefined}
        onFilesChange={onChange}
      />
      {berkas.length > 0 && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {berkas.map((f) => fmtUkuran(f.size)).join(" · ")} — total {fmtUkuran(total)}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{TEKS_LAMPIRAN_ORANG_LAIN}</p>
    </div>
  );
}
