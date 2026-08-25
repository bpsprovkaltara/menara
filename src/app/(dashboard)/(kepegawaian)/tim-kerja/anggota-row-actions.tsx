"use client";

import { useState } from "react";
import { Button } from "@bpsprovkaltara/design-system";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { StatusBanner } from "@/components/forms/StatusBanner";

interface AnggotaRowActionsProps {
  keanggotaanId: string;
  peran: "KETUA" | "WAKIL" | "ANGGOTA";
  jenis: "PRIMARY" | "SECONDARY";
}

export function AnggotaRowActions({
  keanggotaanId,
  peran,
  jenis,
}: AnggotaRowActionsProps) {
  const [mode, setMode] = useState<"idle" | "ubah" | "keluar">("idle");
  const [nextPeran, setNextPeran] = useState(peran);
  const [tgl, setTgl] = useState("");

  const ubah = useApiSubmit<{ peran: string; tanggalEfektif: string }, unknown>({
    url: `/api/v1/tim-kerja/x/anggota/${keanggotaanId}`,
    method: "PATCH",
    refresh: true,
  });
  const keluar = useApiSubmit<{ tanggalEfektif: string; keterangan?: string }, unknown>({
    url: `/api/v1/tim-kerja/x/anggota/${keanggotaanId}`,
    method: "DELETE",
    refresh: true,
  });

  const ketuaDisabled = jenis === "SECONDARY";

  if (mode === "idle") {
    return (
      <div className="flex justify-end gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setMode("ubah")}
        >
          Ubah peran
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setMode("keluar")}
        >
          Keluarkan
        </Button>
      </div>
    );
  }

  if (mode === "ubah") {
    return (
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <select
            value={nextPeran}
            onChange={(e) => setNextPeran(e.target.value as typeof peran)}
            disabled={ketuaDisabled}
            className="rounded-md border bg-background px-2 py-1 text-xs"
          >
            <option value="ANGGOTA">Anggota</option>
            <option value="WAKIL">Wakil</option>
            <option value="KETUA">Ketua</option>
          </select>
          <input
            type="date"
            value={tgl}
            onChange={(e) => setTgl(e.target.value)}
            className="rounded-md border bg-background px-2 py-1 text-xs"
          />
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={async () => {
              if (!tgl) return;
              const ok = await ubah.submit({ peran: nextPeran, tanggalEfektif: tgl });
              if (ok) setMode("idle");
            }}
          >
            Simpan
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>
            Batal
          </Button>
        </div>
        <StatusBanner status={ubah.status} error={ubah.error} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <input
        type="date"
        value={tgl}
        onChange={(e) => setTgl(e.target.value)}
        className="rounded-md border bg-background px-2 py-1 text-xs"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          onClick={async () => {
            if (!tgl) return;
            const ok = await keluar.submit({ tanggalEfektif: tgl });
            if (ok) setMode("idle");
          }}
        >
          Keluarkan
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>
          Batal
        </Button>
      </div>
      <StatusBanner status={keluar.status} error={keluar.error} />
    </div>
  );
}
