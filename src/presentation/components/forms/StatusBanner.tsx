"use client";

import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { EventReveal } from "@/presentation/components/app/event-reveal";

export type SubmitStatus = "idle" | "loading" | "success" | "error";

/** Banner sukses/error di atas form. Sembunyi saat status `idle`/`loading`. */
export function StatusBanner({
  status,
  error,
  successMessage = "Berhasil disimpan.",
}: {
  status: SubmitStatus;
  error?: string | null;
  successMessage?: string;
}) {
  return (
    <>
      <EventReveal show={status === "success"} id="status-success">
        <Alert variant="success">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      </EventReveal>
      <EventReveal show={status === "error"} id="status-error">
        <Alert variant="danger">
          <AlertDescription>{error ?? "Terjadi kesalahan."}</AlertDescription>
        </Alert>
      </EventReveal>
    </>
  );
}
