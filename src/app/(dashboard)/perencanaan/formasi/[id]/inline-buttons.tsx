"use client";

import { useRouter } from "next/navigation";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

/** Hapus (soft-delete) formasi, lalu kembali ke daftar. */
export function DeleteFormasiButton({ formasiId }: { formasiId: string }) {
  const router = useRouter();
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/formasi-jabatan/${formasiId}`,
    method: "DELETE",
    onSuccess: () => router.push("/perencanaan/formasi"),
  });

  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (
          confirm(
            "Hapus formasi ini? Kebutuhan dan penugasan terkait akan ikut hilang."
          )
        ) {
          submit({});
        }
      }}
      className="text-sm text-red-600 hover:text-red-800 underline disabled:opacity-50"
    >
      {status === "loading" ? "Menghapus…" : "Hapus formasi"}
    </button>
  );
}

/** Tutup satu penugasan dengan tgl selesai = hari ini (PATCH). */
export function TutupPenugasanButton({ penugasanId }: { penugasanId: string }) {
  const { submit, status } = useApiSubmit<{ tglSelesai: string }>({
    url: `/api/v1/penugasan-jabatan/${penugasanId}`,
    method: "PATCH",
    refresh: true,
  });

  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (confirm("Tutup penugasan dengan tanggal hari ini?")) {
          submit({ tglSelesai: new Date().toISOString().slice(0, 10) });
        }
      }}
      className="text-xs text-amber-700 hover:text-amber-900 underline disabled:opacity-50"
    >
      {status === "loading" ? "…" : "Tutup"}
    </button>
  );
}

/** Hapus penugasan jabatan. */
export function DeletePenugasanButton({
  penugasanId,
}: {
  penugasanId: string;
}) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penugasan-jabatan/${penugasanId}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (confirm("Hapus penugasan ini?")) submit({});
      }}
      className="text-xs text-red-600 hover:text-red-800 underline disabled:opacity-50"
    >
      {status === "loading" ? "…" : "Hapus"}
    </button>
  );
}
