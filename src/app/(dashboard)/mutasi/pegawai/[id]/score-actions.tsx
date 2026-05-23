"use client";

import { useApiSubmit } from "@/components/forms/useApiSubmit";

export function DeletePenilaianMutasiButton({ id }: { id: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penilaian-mutasi/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (confirm("Hapus penilaian mutasi ini?")) submit({});
      }}
      className="text-xs text-red-600 hover:text-red-800 underline disabled:opacity-50"
    >
      {status === "loading" ? "…" : "Hapus"}
    </button>
  );
}

export function DeletePenilaianTbButton({ id }: { id: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penilaian-tugas-belajar/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (confirm("Hapus penilaian tugas belajar ini?")) submit({});
      }}
      className="text-xs text-red-600 hover:text-red-800 underline disabled:opacity-50"
    >
      {status === "loading" ? "…" : "Hapus"}
    </button>
  );
}
