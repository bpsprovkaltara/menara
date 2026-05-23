import { CheckCircle2, AlertCircle } from "lucide-react";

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
      <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3 py-2 rounded-lg text-sm border border-emerald-200">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>{successMessage}</span>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex items-center gap-2 bg-red-50 text-red-700 px-3 py-2 rounded-lg text-sm border border-red-200">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error ?? "Terjadi kesalahan."}</span>
      </div>
    );
  }
  return null;
}
