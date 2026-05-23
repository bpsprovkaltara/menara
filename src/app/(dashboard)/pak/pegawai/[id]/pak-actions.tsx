"use client";

import { useApiSubmit } from "@/components/forms/useApiSubmit";

export function DeletePenetapanButton({
  penetapanId,
}: {
  penetapanId: string;
}) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penetapan-pak/${penetapanId}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (confirm("Hapus penetapan PAK ini?")) submit({});
      }}
      className="text-xs text-red-600 hover:text-red-800 underline disabled:opacity-50"
    >
      {status === "loading" ? "…" : "Hapus"}
    </button>
  );
}

export function DeleteSkpButton({ skpId }: { skpId: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/skp-tahunan/${skpId}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <button
      type="button"
      disabled={status === "loading"}
      onClick={() => {
        if (confirm("Hapus predikat SKP ini?")) submit({});
      }}
      className="text-xs text-red-600 hover:text-red-800 underline disabled:opacity-50"
    >
      {status === "loading" ? "…" : "Hapus"}
    </button>
  );
}
