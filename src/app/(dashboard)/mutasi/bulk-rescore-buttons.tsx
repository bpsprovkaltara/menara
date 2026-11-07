"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { EventReveal } from "@/presentation/components/app/event-reveal";
import { requestBulkRescore } from "./bulk-rescore";

function useBulkRescore(endpoint: string, periode: string) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "err">(
    "idle"
  );
  const [pesan, setPesan] = useState<string | null>(null);

  const run = async (): Promise<boolean> => {
    setStatus("loading");
    setPesan(null);
    const result = await requestBulkRescore(endpoint, periode);
    if (!result.success) {
      setStatus("err");
      setPesan(result.error);
      return false;
    }
    setStatus("ok");
    setPesan(`${result.data.diproses} pegawai diproses · ${result.data.gagal.length} gagal`);
    router.refresh();
    return true;
  };

  return { run, status, pesan };
}

export function BulkRescoreButtons({
  periode,
  modul,
}: {
  periode: string;
  modul: "mutasi" | "tugas-belajar";
}) {
  const mutasi = useBulkRescore(
    "/api/v1/penilaian-mutasi/rescore-batch",
    periode
  );
  const tb = useBulkRescore(
    "/api/v1/penilaian-tugas-belajar/rescore-batch",
    periode
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {modul === "mutasi" && (
        <ConfirmDialog
          showReason={false}
          title="Skor ulang Mutasi?"
          description={`Seluruh pegawai aktif untuk periode "${periode}" akan dihitung ulang. Hasil sebelumnya akan ditimpa.`}
          confirmLabel="Skor ulang"
          busy={mutasi.status === "loading"}
          error={mutasi.status === "err" ? mutasi.pesan : null}
          onConfirm={mutasi.run}
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={mutasi.status === "loading"}
              iconLeft={<RotateCw className="h-4 w-4" />}
            >
              Skor ulang Mutasi
            </Button>
          }
        />
      )}
      {modul === "tugas-belajar" && (
        <ConfirmDialog
          showReason={false}
          title="Skor ulang TBIB?"
          description={`Seluruh pegawai aktif untuk periode "${periode}" akan dihitung ulang. Hasil sebelumnya akan ditimpa.`}
          confirmLabel="Skor ulang"
          busy={tb.status === "loading"}
          error={tb.status === "err" ? tb.pesan : null}
          onConfirm={tb.run}
          trigger={
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={tb.status === "loading"}
              iconLeft={<RotateCw className="h-4 w-4" />}
            >
              Skor ulang TBIB
            </Button>
          }
        />
      )}
      <EventReveal
        show={Boolean(
          (modul === "mutasi" && mutasi.pesan) ||
            (modul === "tugas-belajar" && tb.pesan)
        )}
        id="rescore-pesan"
      >
        <div className="text-xs text-muted-foreground">
          {modul === "mutasi" && mutasi.pesan && (
            <span
              className={
                mutasi.status === "err" ? "text-destructive" : "text-success"
              }
            >
              {mutasi.pesan}
            </span>
          )}
          {modul === "tugas-belajar" && tb.pesan && (
            <span
              className={
                tb.status === "err" ? "text-destructive" : "text-success"
              }
            >
              {tb.pesan}
            </span>
          )}
        </div>
      </EventReveal>
    </div>
  );
}
