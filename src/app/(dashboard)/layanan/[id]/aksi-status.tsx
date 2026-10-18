"use client";

import { Button, ConfirmDialog } from "@bpsprovkaltara/design-system";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { StatusTiket } from "@/core/services/tiket-transisi";
import type { UbahStatusTiketInput } from "@/shared/validations/layanan.validation";

// R1 hanya KONSULTASI → SELESAI tanpa catatan wajib (spec §9.1). R2 menambah catatan.
const JUDUL_AKSI: Record<Exclude<StatusTiket, "TERBUKA">, { tombol: string; konfirmasi: string }> = {
  SELESAI: {
    tombol: "Tandai selesai",
    konfirmasi: "Tandai konsultasi ini selesai? Tiket ditutup dan tidak dapat dibalas lagi.",
  },
};

function AksiSatu({ tiketId, ke }: { tiketId: string; ke: Exclude<StatusTiket, "TERBUKA"> }) {
  const { submit, status, error } = useApiSubmit<UbahStatusTiketInput>({
    url: `/api/v1/layanan/tiket/${tiketId}/status`,
    refresh: true,
  });
  const teks = JUDUL_AKSI[ke];
  return (
    <ConfirmDialog
      showReason={false}
      title={teks.konfirmasi}
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({ ke })}
      trigger={
        <Button type="button" variant="outline">
          {teks.tombol}
        </Button>
      }
    />
  );
}

export function AksiStatus({ tiketId, transisi }: { tiketId: string; transisi: StatusTiket[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {transisi
        .filter((ke): ke is Exclude<StatusTiket, "TERBUKA"> => ke !== "TERBUKA")
        .map((ke) => (
          <AksiSatu key={ke} tiketId={tiketId} ke={ke} />
        ))}
    </div>
  );
}
