"use client";

import { useRouter } from "next/navigation";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

/** Hapus (soft-delete) formasi, lalu kembali ke daftar. */
export function DeleteFormasiButton({ formasiId }: { formasiId: string }) {
  const router = useRouter();
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/formasi-jabatan/${formasiId}`,
    method: "DELETE",
    onSuccess: () => router.push("/perencanaan/formasi"),
  });

  return (
    <ConfirmDeleteDialog
      title="Hapus formasi ini?"
      description="Kebutuhan dan penugasan terkait akan ikut hilang. Tindakan ini tidak dapat dibatalkan."
      confirmLabel="Hapus formasi"
      loading={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={
        <Button
          type="button"
          variant="danger-outline"
          size="sm"
          loading={status === "loading"}
        >
          Hapus formasi
        </Button>
      }
    />
  );
}

/** Tutup satu penugasan dengan tgl selesai = hari ini (PATCH). */
export function TutupPenugasanButton({ penugasanId }: { penugasanId: string }) {
  const { submit, status, error } = useApiSubmit<{ tglSelesai: string }>({
    url: `/api/v1/penugasan-jabatan/${penugasanId}`,
    method: "PATCH",
    refresh: true,
  });

  return (
    <ConfirmDeleteDialog
      title="Tutup penugasan ini?"
      description="Penugasan akan ditutup dengan tanggal hari ini."
      confirmLabel="Tutup"
      loading={status === "loading"}
      error={error}
      onConfirm={() =>
        submit({ tglSelesai: new Date().toISOString().slice(0, 10) })
      }
      trigger={
        <Button
          type="button"
          variant="link"
          size="sm"
          loading={status === "loading"}
          className="h-auto p-0 text-warning"
        >
          Tutup
        </Button>
      }
    />
  );
}

/** Hapus penugasan jabatan. */
export function DeletePenugasanButton({
  penugasanId,
}: {
  penugasanId: string;
}) {
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penugasan-jabatan/${penugasanId}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <ConfirmDeleteDialog
      title="Hapus penugasan ini?"
      loading={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={
        <Button
          type="button"
          variant="link"
          size="sm"
          loading={status === "loading"}
          className="h-auto p-0 text-destructive"
        >
          Hapus
        </Button>
      }
    />
  );
}
