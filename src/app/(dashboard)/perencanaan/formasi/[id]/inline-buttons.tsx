"use client";

import { useRouter } from "next/navigation";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";

/** Hapus (soft-delete) formasi, lalu kembali ke daftar. */
export function DeleteFormasiButton({ formasiId }: { formasiId: string }) {
  const router = useRouter();
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/formasi-jabatan/${formasiId}`,
    method: "DELETE",
    onSuccess: () => router.push("/perencanaan/formasi"),
  });

  return (
    <Button
      type="button"
      variant="danger-outline"
      size="sm"
      loading={status === "loading"}
      onClick={() => {
        if (
          confirm(
            "Hapus formasi ini? Kebutuhan dan penugasan terkait akan ikut hilang."
          )
        ) {
          submit({});
        }
      }}
    >
      Hapus formasi
    </Button>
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
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={status === "loading"}
      className="h-auto p-0 text-warning"
      onClick={() => {
        if (confirm("Tutup penugasan dengan tanggal hari ini?")) {
          submit({ tglSelesai: new Date().toISOString().slice(0, 10) });
        }
      }}
    >
      Tutup
    </Button>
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
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={status === "loading"}
      className="h-auto p-0 text-destructive"
      onClick={() => {
        if (confirm("Hapus penugasan ini?")) submit({});
      }}
    >
      Hapus
    </Button>
  );
}
