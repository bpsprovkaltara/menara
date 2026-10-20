"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SectionCard } from "@bpsprovkaltara/design-system";
import { FormField } from "@/presentation/components/forms/FormField";
import { Textarea } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { TEKS_JANGAN_NIP } from "@/shared/constants/layanan";
import {
  BATAS_TIKET,
  balasTiketSchema,
  type BalasTiketInput,
} from "@/shared/validations/layanan.validation";

export function BalasForm({ tiketId }: { tiketId: string }) {
  const router = useRouter();
  const [isi, setIsi] = useState("");
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const [fokusId, setFokusId] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<BalasTiketInput, { id: string }>({
    url: `/api/v1/layanan/tiket/${tiketId}/balasan`,
    onSuccess: (data) => {
      setIsi("");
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
            setGalatKlien(`Balasan wajib diisi, paling banyak ${BATAS_TIKET.isiMaks} karakter.`);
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
            successMessage="Balasan terkirim."
          />
        </div>
        <FormField label="Balasan" required hint={TEKS_JANGAN_NIP}>
          <Textarea
            aria-label="Balasan"
            required
            rows={4}
            maxLength={BATAS_TIKET.isiMaks}
            value={isi}
            onChange={(e) => setIsi(e.target.value)}
          />
        </FormField>
        <SubmitButton isSubmitting={status === "loading"}>Kirim balasan</SubmitButton>
      </form>
    </SectionCard>
  );
}
