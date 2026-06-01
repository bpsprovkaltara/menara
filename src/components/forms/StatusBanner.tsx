import { Alert, AlertDescription } from "@bpsprovkaltara/design-system";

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
  if (status === "success") {
    return (
      <Alert variant="success">
        <AlertDescription>{successMessage}</AlertDescription>
      </Alert>
    );
  }
  if (status === "error") {
    return (
      <Alert variant="danger">
        <AlertDescription>{error ?? "Terjadi kesalahan."}</AlertDescription>
      </Alert>
    );
  }
  return null;
}
