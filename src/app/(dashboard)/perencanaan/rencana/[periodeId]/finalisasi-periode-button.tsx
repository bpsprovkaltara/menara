"use client";

import { CheckCircle2 } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

/**
 * Finalisasi BUKAN realisasi — hanya mengunci rencana periode ini sebagai
 * baseline untuk periode berikutnya (edit/hapus rencana di periode ini
 * ditolak sesudahnya). Data pegawai nyata tidak disentuh sama sekali di
 * sini; realisasi tetap aksi terpisah, per-baris, kapan saja.
 */
export function FinalisasiPeriodeButton({
  periodeId,
  labelPeriode,
}: {
  periodeId: string;
  labelPeriode: string;
}) {
  const { submit, status, error } = useApiSubmit({
    url: `/api/v1/periode-perencanaan/${periodeId}/finalisasi`,
    method: "POST",
    refresh: true,
  });

  return (
    <ConfirmDialog
      showReason={false}
      title={`Finalisasi ${labelPeriode}?`}
      description="Rencana di periode ini akan dikunci — tidak bisa ditambah, diubah, atau dihapus lagi. Ini bukan realisasi: data pegawai nyata tidak berubah. Periode berikutnya akan terbuka untuk rencana baru."
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={
        <Button size="sm" iconLeft={<CheckCircle2 className="h-4 w-4" />}>
          Finalisasi Periode
        </Button>
      }
    />
  );
}
