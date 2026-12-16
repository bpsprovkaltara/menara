"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { Label } from "@/presentation/components/ui/label";
import { FormDialog } from "@/presentation/components/ui/form-dialog";
import { DateInput } from "@/presentation/components/forms/inputs";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";

/** Mengakhiri penetapan: tanggal selesai wajib setelah tanggal mulai (eksklusif). */
export function AkhiriPetugasButton({ id, nama, mulai }: { id: string; nama: string; mulai: string }) {
  const [buka, setBuka] = useState(false);
  const [tanggal, setTanggal] = useState("");
  const { submit, status, error } = useApiSubmit<{ tanggalSelesai: string }, unknown>({
    url: `/api/v1/petugas-layanan/${id}`,
    method: "PATCH",
    refresh: true,
    onSuccess: () => setBuka(false),
  });
  const labelId = `akhiri-${id}-label`;

  return (
    <FormDialog
      title="Akhiri penetapan"
      description={`${nama} · mulai ${mulai}`}
      open={buka}
      onOpenChange={setBuka}
      trigger={
        <Button size="sm" variant="ghost" aria-label={`Akhiri penetapan ${nama}`}>
          Akhiri
        </Button>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); void submit({ tanggalSelesai: tanggal }); }}
      >
        <StatusBanner status={status} error={error} />
        {/* DatePicker DS belum menerima id/aria (issue DS #32): grup memberi nama kontrolnya. */}
        <div role="group" aria-labelledby={labelId} className="space-y-1.5">
          <Label id={labelId}>Tanggal selesai</Label>
          <DateInput value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          {tanggal && tanggal <= mulai ? (
            <p className="text-xs text-destructive">Tanggal selesai harus setelah {mulai}.</p>
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setBuka(false)}>Batal</Button>
          <Button type="submit" disabled={status === "loading" || !tanggal || tanggal <= mulai}>
            {status === "loading" ? "Menyimpan…" : "Simpan"}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
