"use client";

import { useState } from "react";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

type Hasil = { status: "BERHASIL" | "GAGAL"; pesan?: string };

/** Pemicu manual. Kegagalan sinkronisasi datang sebagai hasil 200, jadi dibaca dari `status`. */
export function SinkronkanButton({ disabled }: { disabled: boolean }) {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const normal = useApiSubmit<Record<string, never>, Hasil>({ url: "/api/v1/sinkronisasi-tim", refresh: true, onSuccess: (data) => setHasil(data) });
  // Pemulihan: muat ulang penuh lewat snapshot (membuang baris yang tak lagi dikirim Kinara).
  const pulih = useApiSubmit<Record<string, never>, Hasil>({ url: "/api/v1/sinkronisasi-tim?mode=snapshot", refresh: true, onSuccess: (data) => setHasil(data) });
  const loading = normal.status === "loading" || pulih.status === "loading";
  const error = normal.error ?? pulih.error;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button disabled={disabled || loading} onClick={() => { setHasil(null); void normal.submit({}); }}>
          {normal.status === "loading" ? "Menyinkronkan…" : "Sinkronkan sekarang"}
        </Button>
        <Button variant="outline" disabled={disabled || loading} onClick={() => { setHasil(null); void pulih.submit({}); }}>
          {pulih.status === "loading" ? "Memuat ulang…" : "Muat ulang penuh (pemulihan)"}
        </Button>
      </div>
      <div role="status" aria-live="polite">
        {error ? (
          <Alert variant="danger"><AlertDescription>{error}</AlertDescription></Alert>
        ) : hasil?.status === "BERHASIL" ? (
          <Alert variant="success"><AlertDescription>Sinkronisasi berhasil.</AlertDescription></Alert>
        ) : hasil?.status === "GAGAL" ? (
          <Alert variant="danger"><AlertDescription>Sinkronisasi gagal: {hasil.pesan}</AlertDescription></Alert>
        ) : null}
      </div>
    </div>
  );
}
