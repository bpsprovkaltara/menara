"use client";

import { Button } from "@/presentation/components/ui/button";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { ModulPoin } from "@/generated/prisma/client";

export function RekomendasiButton({
  pegawaiId,
  periode,
  modul,
  sudahDirekomendasikan,
}: {
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  sudahDirekomendasikan: boolean;
}) {
  const { submit, status, error } = useApiSubmit<{
    pegawaiId: string;
    periode: string;
    modul: ModulPoin;
  }>({
    url: "/api/v1/rekomendasi",
    method: "POST",
    refresh: true,
  });

  if (sudahDirekomendasikan) {
    return (
      <Button size="sm" variant="outline" disabled>
        Direkomendasikan
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        loading={status === "loading"}
        onClick={() => submit({ pegawaiId, periode, modul })}
      >
        Rekomendasikan
      </Button>
      {/* Jangan gagal senyap — tampilkan alasan gagal (mis. validasi server). */}
      {status === "error" && error && (
        <span className="max-w-[14rem] text-right text-xs text-destructive">{error}</span>
      )}
    </div>
  );
}
