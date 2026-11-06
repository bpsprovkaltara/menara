"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { JabatanPenugasanRow } from "./jabatan-penugasan-form-drawer";

/** Hapus jabatan penugasan. 409 "masih dipakai slot tim" tampil di dialog. */
export function JabatanPenugasanDeleteButton({ row }: { row: JabatanPenugasanRow }) {
  const { submit, status, error } = useApiSubmit<Record<string, never>, unknown>({
    url: `/api/v1/jabatan-penugasan/${row.id}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <ConfirmDialog
      variant="destructive"
      title={`Hapus jabatan ${row.kode}?`}
      description="Jabatan penugasan yang masih dipakai slot tim tidak dapat dihapus."
      trigger={
        <Button size="sm" variant="ghost" iconLeft={<Trash2 className="h-3 w-3" />}>
          Hapus
        </Button>
      }
      busy={status === "loading"}
      error={error}
      onConfirm={async () => {
        // Kembalikan hasil submit: dialog tertutup hanya saat sukses, error
        // 409 "masih dipakai" tetap terlihat.
        return await submit({});
      }}
    />
  );
}
