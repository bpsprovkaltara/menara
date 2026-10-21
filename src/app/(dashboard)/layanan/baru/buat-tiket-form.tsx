"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SectionCard } from "@bpsprovkaltara/design-system";
import { FormField } from "@/presentation/components/forms/FormField";
import { Checkbox, Textarea, TextInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import {
  TEKS_CUTI,
  TEKS_JANGAN_NIP,
  TEKS_KIRIM_PROVINSI,
  TEKS_PEMBACA_TIKET,
} from "@/shared/constants/layanan";
import { BATAS_TIKET, buatTiketSchema } from "@/shared/validations/layanan.validation";
import { LampiranField, formPesan, galatLampiranKlien } from "../lampiran-field";

export function BuatTiketForm() {
  const router = useRouter();
  const [judul, setJudul] = useState("");
  const [uraian, setUraian] = useState("");
  const [kirimKeProvinsi, setKirimKeProvinsi] = useState(false);
  const [berkas, setBerkas] = useState<File[]>([]);
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<FormData, { id: string }>({
    url: "/api/v1/layanan/tiket",
    onSuccess: (data) => router.push(`/layanan/${data.id}`),
  });

  return (
    <SectionCard title="Konsultasi baru">
      <form
        noValidate
        className="max-w-2xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const hasil = buatTiketSchema.safeParse({ laci: "KONSULTASI", judul, uraian, kirimKeProvinsi });
          if (!hasil.success) {
            setGalatKlien(hasil.error.issues[0]?.path[0] === "judul" ? `Judul ${BATAS_TIKET.judulMin}–${BATAS_TIKET.judulMaks} karakter.` : `Uraian paling banyak ${BATAS_TIKET.isiMaks} karakter.`);
            return;
          }
          const galat =
            !hasil.data.uraian && berkas.length === 0
              ? "Tulis uraian atau lampirkan berkas."
              : galatLampiranKlien(berkas);
          if (galat) {
            setGalatKlien(galat);
            return;
          }
          setGalatKlien(null);
          void submit(
            formPesan(
              {
                laci: hasil.data.laci,
                judul: hasil.data.judul,
                uraian: hasil.data.uraian ?? "",
                kirimKeProvinsi: String(hasil.data.kirimKeProvinsi),
              },
              berkas,
            ),
          );
        }}
      >
        <div aria-live="polite">
          <StatusBanner status={galatKlien ? "error" : status} error={galatKlien ?? error} successMessage="Tiket terkirim." />
        </div>
        <p className="text-sm text-muted-foreground">{TEKS_CUTI}</p>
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
        <FormField label="Uraian" hint={TEKS_JANGAN_NIP}>
          <Textarea
            aria-label="Uraian"
            rows={6}
            maxLength={BATAS_TIKET.isiMaks}
            value={uraian}
            onChange={(e) => setUraian(e.target.value)}
          />
        </FormField>
        <LampiranField berkas={berkas} onChange={setBerkas} disabled={status === "loading"} />
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{TEKS_PEMBACA_TIKET}</p>
          <Checkbox
            label="Kirim ke provinsi"
            checked={kirimKeProvinsi}
            onChange={(e) => setKirimKeProvinsi(e.target.checked)}
          />
          <p className="text-xs text-muted-foreground">{TEKS_KIRIM_PROVINSI}</p>
        </div>
        <SubmitButton isSubmitting={status === "loading"}>Kirim</SubmitButton>
      </form>
    </SectionCard>
  );
}
