"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";

interface AnggotaRowActionsProps {
  timKerjaId: string;
  keanggotaanId: string;
  jabatanPenugasanId: string;
  slotOptions: { id: string; nama: string }[];
}

export function AnggotaRowActions({
  timKerjaId,
  keanggotaanId,
  jabatanPenugasanId,
  slotOptions,
}: AnggotaRowActionsProps) {
  const [mode, setMode] = useState<"idle" | "ubah" | "keluar">("idle");
  const [nextJabatan, setNextJabatan] = useState(jabatanPenugasanId);
  const [tgl, setTgl] = useState("");
  const [keterangan, setKeterangan] = useState("");

  const ubah = useApiSubmit<
    { jabatanPenugasanId: string; tanggalEfektif: string },
    unknown
  >({
    url: `/api/v1/tim-kerja/${timKerjaId}/anggota/${keanggotaanId}`,
    method: "PATCH",
    refresh: true,
  });
  const keluar = useApiSubmit<
    { tanggalEfektif: string; keterangan?: string },
    unknown
  >({
    url: `/api/v1/tim-kerja/${timKerjaId}/anggota/${keanggotaanId}`,
    method: "DELETE",
    refresh: true,
    sendBodyOnDelete: true,
  });

  if (mode === "idle") {
    return (
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => setMode("ubah")}>
          Ubah jabatan
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setMode("keluar")}>
          Keluarkan
        </Button>
      </div>
    );
  }

  if (mode === "ubah") {
    return (
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor={`jabatan-${keanggotaanId}`} className="sr-only">
            Jabatan penugasan baru
          </label>
          <select
            id={`jabatan-${keanggotaanId}`}
            value={nextJabatan}
            onChange={(e) => setNextJabatan(e.target.value)}
            className="rounded-md border bg-background px-2 py-1 text-xs"
          >
            {slotOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </select>
          <label htmlFor={`tgl-ubah-${keanggotaanId}`} className="sr-only">
            Tanggal efektif ubah jabatan
          </label>
          <input
            id={`tgl-ubah-${keanggotaanId}`}
            type="date"
            value={tgl}
            onChange={(e) => setTgl(e.target.value)}
            className="rounded-md border bg-background px-2 py-1 text-xs"
          />
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={!tgl || !nextJabatan}
            onClick={async () => {
              if (!tgl || !nextJabatan) return;
              const ok = await ubah.submit({
                jabatanPenugasanId: nextJabatan,
                tanggalEfektif: tgl,
              });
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
      <label htmlFor={`tgl-keluar-${keanggotaanId}`} className="sr-only">
        Tanggal efektif keluar
      </label>
      <input
        id={`tgl-keluar-${keanggotaanId}`}
        type="date"
        value={tgl}
        onChange={(e) => setTgl(e.target.value)}
        className="rounded-md border bg-background px-2 py-1 text-xs"
      />
      <label htmlFor={`ket-keluar-${keanggotaanId}`} className="sr-only">
        Keterangan keluar
      </label>
      <input
        id={`ket-keluar-${keanggotaanId}`}
        value={keterangan}
        onChange={(e) => setKeterangan(e.target.value)}
        placeholder="Keterangan (opsional)"
        className="rounded-md border bg-background px-2 py-1 text-xs"
      />
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="destructive"
          disabled={!tgl}
          onClick={async () => {
            if (!tgl) return;
            const payload: { tanggalEfektif: string; keterangan?: string } = {
              tanggalEfektif: tgl,
            };
            if (keterangan) payload.keterangan = keterangan;
            const ok = await keluar.submit(payload);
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
