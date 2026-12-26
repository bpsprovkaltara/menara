"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";

import type { FormasiFormOptions } from "./formasi-form-drawer";
import { FormasiEditDialog } from "./[id]/formasi-edit-form";
import { RowDetail } from "@/presentation/lib/ds-link";

const iconBtn =
  "flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-[color,background-color,transform] duration-fast ease-out hover:bg-surface-sunken hover:text-content-primary active:scale-95";

export function FormasiRowActions({
  formasiId,
  namaJabatan,
  options,
  defaults,
}: {
  formasiId: string;
  namaJabatan: string;
  options: FormasiFormOptions;
  defaults: { satkerId: string; jabatanId: string };
}) {
  const { submit, status, error } = useApiSubmit({
    url: `/api/v1/formasi-jabatan/${formasiId}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <div className="flex items-center justify-end gap-1">
      <RowDetail
        href={`/perencanaan/formasi/${formasiId}`}
        label={`Lihat detail formasi ${namaJabatan}`}
      />

      <FormasiEditDialog
        formasiId={formasiId}
        satkerOptions={options.satker}
        jabatanOptions={options.jabatan}
        defaults={defaults}
        trigger={
          <button type="button" aria-label="Edit" title="Edit" className={iconBtn}>
            <Pencil className="h-4 w-4" />
          </button>
        }
      />

      <ConfirmDialog

        showReason={false}
        title="Hapus formasi ini?"
        description={`Formasi "${namaJabatan}" akan dihapus beserta semua kebutuhan dan penugasannya. Tindakan ini tidak dapat dibatalkan.`}
        busy={status === "loading"}
        error={error}
        onConfirm={() => submit({})}
        trigger={
          <button
            type="button"
            aria-label="Hapus"
            title="Hapus"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-[color,background-color,transform] duration-fast ease-out hover:bg-destructive/10 hover:text-destructive active:scale-95"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        }
      />
    </div>
  );
}
