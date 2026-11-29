"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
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
  });

  if (!buka) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setBuka(true)} aria-label={`Akhiri penetapan ${nama}`}>
        Akhiri
      </Button>
    );
  }
  return (
    <form
      className="flex flex-col items-end gap-2"
      onSubmit={(e) => { e.preventDefault(); void submit({ tanggalSelesai: tanggal }); }}
    >
      <StatusBanner status={status} error={error} />
      <div className="flex items-center gap-2">
        <Input type="date" required value={tanggal} min={mulai} aria-label={`Tanggal selesai ${nama}`}
          onChange={(e) => setTanggal(e.target.value)} />
        <Button size="sm" type="submit" disabled={status === "loading"}>Simpan</Button>
        <Button size="sm" type="button" variant="ghost" onClick={() => setBuka(false)}>Batal</Button>
      </div>
    </form>
  );
}
