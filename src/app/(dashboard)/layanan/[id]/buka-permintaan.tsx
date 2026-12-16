"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { FormField } from "@/presentation/components/forms/FormField";
import { Textarea, TextInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { KategoriPerubahanData } from "@/core/services/tiket-transisi";
import { PILIHAN_KATEGORI, TEKS_JANGAN_NIP, TEKS_PRESENSI } from "@/shared/constants/layanan";
import {
  BATAS_TIKET,
  bukaPermintaanSchema,
  type BukaPermintaanInput,
} from "@/shared/validations/layanan.validation";
import { PilihanRadio } from "../pilihan-radio";

/**
 * Penjawab membuka permintaan perubahan data dari konsultasi ini (spec §9.3 R2).
 * Tiket baru mewarisi pemilik dan jalur konsultasi; pemilik diberi tahu.
 */
export function BukaPermintaan({ tiketId, judulAsal }: { tiketId: string; judulAsal: string }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [kategori, setKategori] = useState<KategoriPerubahanData>("PRESENSI");
  const [judul, setJudul] = useState(judulAsal);
  const [uraian, setUraian] = useState("");
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<BukaPermintaanInput, { id: string }>({
    url: `/api/v1/layanan/tiket/${tiketId}/permintaan`,
    onSuccess: (data) => {
      setBuka(false);
      router.push(`/layanan/${data.id}`);
    },
  });

  return (
    <FormSheet
      title="Buka permintaan perubahan data"
      description="Permintaan baru tertaut ke konsultasi ini dan dapat dibaca orang yang sama."
      open={buka}
      onOpenChange={setBuka}
      trigger={
        <Button type="button" variant="outline">
          Buka permintaan perubahan data
        </Button>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const hasil = bukaPermintaanSchema.safeParse({
            jenisPermintaan: "PERUBAHAN_DATA",
            kategoriPerubahanData: kategori,
            judul,
            uraian,
          });
          if (!hasil.success) {
            setGalatKlien(
              hasil.error.issues[0]?.path[0] === "judul"
                ? `Judul ${BATAS_TIKET.judulMin}–${BATAS_TIKET.judulMaks} karakter.`
                : `Uraian wajib diisi, paling banyak ${BATAS_TIKET.isiMaks} karakter.`,
            );
            return;
          }
          setGalatKlien(null);
          void submit(hasil.data);
        }}
      >
        <div aria-live="polite">
          <StatusBanner
            status={galatKlien ? "error" : status}
            error={galatKlien ?? error}
            successMessage="Permintaan dibuka."
          />
        </div>
        <div className="space-y-1">
          <PilihanRadio
            legend="Kategori"
            value={kategori}
            onChange={setKategori}
            pilihan={PILIHAN_KATEGORI}
            disabled={status === "loading"}
          />
          {kategori === "PRESENSI" && <p className="text-xs text-muted-foreground">{TEKS_PRESENSI}</p>}
        </div>
        <FormField label="Judul" required>
          <TextInput
            aria-label="Judul"
            required
            minLength={BATAS_TIKET.judulMin}
            maxLength={BATAS_TIKET.judulMaks}
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
          />
        </FormField>
        <FormField label="Uraian" required hint={TEKS_JANGAN_NIP}>
          <Textarea
            aria-label="Uraian"
            required
            rows={4}
            maxLength={BATAS_TIKET.isiMaks}
            value={uraian}
            onChange={(e) => setUraian(e.target.value)}
          />
        </FormField>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={status === "loading"} onClick={() => setBuka(false)}>
            Batal
          </Button>
          <SubmitButton isSubmitting={status === "loading"}>Buka permintaan</SubmitButton>
        </div>
      </form>
    </FormSheet>
  );
}
