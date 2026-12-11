"use client";

import { useId, useRef, useState } from "react";
import { FileCheck2 } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { ConfirmDialog } from "@/presentation/components/ui/confirm-action-dialog";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { BATAS_LAMPIRAN, BIDANG_LAMPIRAN } from "@/shared/utils/lampiran";

/** Unggah naskah final yang sudah ditandatangani; menutup tiket sebagai Dikabulkan (spec surat tugas §8.5). */
export function UnggahFinal({ tiketId }: { tiketId: string }) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [berkas, setBerkas] = useState<File | null>(null);
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<FormData>({
    url: `/api/v1/layanan/tiket/${tiketId}/surat-tugas/final`,
    refresh: true,
  });

  function pilih(f: File | null) {
    setBerkas(null);
    if (!f) return setGalatKlien(null);
    // Pemeriksaan awal demi kenyamanan; server memeriksa tipe dari isi berkas.
    if (f.size > BATAS_LAMPIRAN.ukuranMaks) return setGalatKlien("Berkas melebihi 5 MB.");
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") return setGalatKlien("Naskah final harus berkas PDF.");
    setGalatKlien(null);
    setBerkas(f);
  }

  return (
    <section aria-labelledby={`${inputId}-judul`} className="mt-5 space-y-3 border-t border-border-subtle pt-4">
      <h3 id={`${inputId}-judul`} className="text-sm font-semibold text-foreground">
        Unggah naskah final
      </h3>
      <div aria-live="polite">
        <StatusBanner status={galatKlien ? "error" : status === "loading" ? "idle" : status} error={galatKlien ?? error} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor={inputId} className="text-sm font-medium">
            Naskah yang sudah ditandatangani (PDF, maks. 5 MB)
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="application/pdf,.pdf"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-surface-raised file:px-3 file:py-1.5 file:text-sm"
            onChange={(e) => pilih(e.target.files?.[0] ?? null)}
          />
        </div>
        <ConfirmDialog
          showReason={false}
          title="Unggah naskah final dan tutup permintaan ini?"
          description="Permintaan ditutup sebagai Dikabulkan dan pemohon dapat mengunduh naskah. Langkah ini tidak dapat dibatalkan."
          confirmLabel="Unggah dan tutup"
          busy={status === "loading"}
          error={error}
          onConfirm={() => {
            if (!berkas) return false;
            const fd = new FormData();
            fd.append(BIDANG_LAMPIRAN, berkas);
            return submit(fd);
          }}
          trigger={
            <Button type="button" size="sm" disabled={!berkas}>
              <FileCheck2 className="h-4 w-4" aria-hidden /> Unggah naskah final
            </Button>
          }
        />
      </div>
    </section>
  );
}
