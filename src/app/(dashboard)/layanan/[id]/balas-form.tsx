"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { FormField } from "@/presentation/components/forms/FormField";
import { Textarea } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { TEKS_JANGAN_NIP } from "@/shared/constants/layanan";
import { BATAS_TIKET, balasTiketSchema } from "@/shared/validations/layanan.validation";
import { LampiranField, formPesan, galatLampiranKlien } from "../lampiran-field";

export function BalasForm({ tiketId }: { tiketId: string }) {
  const router = useRouter();
  const [isi, setIsi] = useState("");
  const [berkas, setBerkas] = useState<File[]>([]);
  // Mengganti key me-remount pemilih berkas supaya pilihannya kosong lagi.
  const [kunciBerkas, setKunciBerkas] = useState(0);
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const [fokusId, setFokusId] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<FormData, { id: string }>({
    url: `/api/v1/layanan/tiket/${tiketId}/balasan`,
    onSuccess: (data) => {
      setIsi("");
      setBerkas([]);
      setKunciBerkas((k) => k + 1);
      setFokusId(data.id);
      router.refresh();
    },
  });

  // Entri baru muncul setelah refresh selesai; fokus dipindah begitu elemennya ada.
  useEffect(() => {
    if (!fokusId) return;
    let percobaan = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(`entri-${fokusId}`);
      if (el || ++percobaan > 20) {
        el?.focus();
        clearInterval(timer);
        setFokusId(null);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [fokusId]);

  return (
    <SectionCard title="Balas">
      <form
        noValidate
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const hasil = balasTiketSchema.safeParse({ isi });
          if (!hasil.success) {
            setGalatKlien(`Balasan paling banyak ${BATAS_TIKET.isiMaks} karakter.`);
            return;
          }
          const galat =
            !hasil.data.isi && berkas.length === 0
              ? "Tulis balasan atau lampirkan berkas."
              : galatLampiranKlien(berkas);
          if (galat) {
            setGalatKlien(galat);
            return;
          }
          setGalatKlien(null);
          void submit(formPesan({ isi: hasil.data.isi ?? "" }, berkas));
        }}
      >
        <div aria-live="polite">
          <StatusBanner
            status={galatKlien ? "error" : status}
            error={galatKlien ?? error}
            successMessage="Balasan terkirim."
          />
        </div>
        <FormField label="Balasan" hint={TEKS_JANGAN_NIP}>
          <Textarea
            aria-label="Balasan"
            rows={4}
            maxLength={BATAS_TIKET.isiMaks}
            value={isi}
            onChange={(e) => setIsi(e.target.value)}
          />
        </FormField>
        <LampiranField
          key={kunciBerkas}
          berkas={berkas}
          onChange={setBerkas}
          disabled={status === "loading"}
        />
        <SubmitButton isSubmitting={status === "loading"}>Kirim balasan</SubmitButton>
      </form>
    </SectionCard>
  );
}
