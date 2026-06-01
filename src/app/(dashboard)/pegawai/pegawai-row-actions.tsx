"use client";

import Link from "next/link";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import {
  PegawaiFormDrawer,
  type PegawaiFormOptions,
} from "./pegawai-form-drawer";

const iconBtn =
  "flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary";

export function PegawaiRowActions({
  pegawaiId,
  nama,
  options,
}: {
  pegawaiId: string;
  nama: string;
  options: PegawaiFormOptions;
}) {
  const { submit, status } = useApiSubmit({
    url: `/api/v1/pegawai/${pegawaiId}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        href={`/pegawai/${pegawaiId}`}
        aria-label="Lihat detail"
        title="Lihat"
        className={iconBtn}
      >
        <Eye className="h-4 w-4" />
      </Link>

      <PegawaiFormDrawer
        mode="edit"
        pegawaiId={pegawaiId}
        options={options}
        trigger={
          <button type="button" aria-label="Edit" title="Edit" className={iconBtn}>
            <Pencil className="h-4 w-4" />
          </button>
        }
      />

      <ConfirmDeleteDialog
        title="Hapus pegawai ini?"
        description={`Data "${nama}" akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
        loading={status === "loading"}
        onConfirm={() => submit({})}
        trigger={
          <button
            type="button"
            aria-label="Hapus"
            title="Hapus"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        }
      />
    </div>
  );
}
