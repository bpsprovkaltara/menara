"use client";

import { useState } from "react";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

type Hasil = { status: "BERHASIL" | "GAGAL"; pesan?: string };

/** Pemicu manual. Kegagalan sinkronisasi datang sebagai hasil 200, jadi dibaca dari `status`. */
export function SinkronkanButton({ disabled }: { disabled: boolean }) {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const { submit, status, error } = useApiSubmit<Record<string, never>, Hasil>({
    url: "/api/v1/sinkronisasi-tim",
    refresh: true,
    onSuccess: (data) => setHasil(data),
  });

  return (
    <div className="space-y-3">
      <Button
        disabled={disabled || status === "loading"}
        onClick={() => { setHasil(null); void submit({}); }}
      >
        {status === "loading" ? "Menyinkronkan…" : "Sinkronkan sekarang"}
      </Button>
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
