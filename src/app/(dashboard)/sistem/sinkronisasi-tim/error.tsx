"use client";

import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";

/** Galat memuat status sinkronisasi; pesan teknis tidak ditampilkan. */
export default function SinkronisasiTimError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-4">
      <Alert variant="danger">
        <AlertDescription>Status sinkronisasi tidak dapat dimuat. Coba lagi sebentar lagi.</AlertDescription>
      </Alert>
      <Button variant="outline" onClick={reset}>Muat ulang</Button>
    </div>
  );
}
