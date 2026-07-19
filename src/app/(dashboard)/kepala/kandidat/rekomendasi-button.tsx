"use client";

import { Button } from "@bpsprovkaltara/design-system";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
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
  const { submit, status } = useApiSubmit<{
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
    <Button
      size="sm"
      loading={status === "loading"}
      onClick={() => submit({ pegawaiId, periode, modul })}
    >
      Rekomendasikan
    </Button>
  );
}
