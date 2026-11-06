"use client";

import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { STATUS_PENGISIAN_LABELS } from "@/shared/constants";
import { StatusPengisian } from "@/generated/prisma/enums";

export interface RekonsiliasiPegawaiItem {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jabatanPenugasan: string | null;
  score: number;
  alasan: string[];
}

export function RekonsiliasiPegawaiPanel({
  formasiId,
  candidates,
}: {
  formasiId: string;
  candidates: RekonsiliasiPegawaiItem[];
}) {
  const router = useRouter();
  const { submit, status, error } = useApiSubmit<Record<string, unknown>>({
    url: "/api/v1/penugasan-jabatan",
    method: "POST",
    onSuccess: () => router.refresh(),
  });

  return (
    <div className="space-y-3">
      <StatusBanner status={status} error={error} />
      {candidates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Belum ada kandidat aktif tanpa penugasan aktif di satuan kerja ini.
        </p>
      ) : (
        <div className="divide-y divide-border-subtle">
          {candidates.map((candidate) => (
            <div
              key={candidate.id}
              className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between"
            >
              <div className="min-w-0">
                <div className="font-medium text-foreground">
                  {candidate.namaLengkap}
                </div>
                <div className="text-xs text-muted-foreground">
                  {candidate.nip} · {candidate.jabatanPenugasan ?? candidate.jabatan}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {candidate.alasan.map((reason) => (
                    <span
                      key={reason}
                      className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                    >
                      {reason}
                    </span>
                  ))}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={status === "loading"}
                iconLeft={<UserPlus className="h-4 w-4" />}
                onClick={() =>
                  submit({
                    formasiJabatanId: formasiId,
                    pegawaiId: candidate.id,
                    statusPengisian: StatusPengisian.DEFINITIF,
                    tglMulai: new Date().toISOString().slice(0, 10),
                    tglSelesai: null,
                  })
                }
              >
                {STATUS_PENGISIAN_LABELS.DEFINITIF}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
