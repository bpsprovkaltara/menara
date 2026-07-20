"use client";

import Link from "next/link";
import { Eye, Trash2 } from "lucide-react";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { ConfirmDialog } from "@bpsprovkaltara/design-system";

const iconBtn =
  "flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary";

export function PegawaiRowActions({
  pegawaiId,
  nama,
}: {
  pegawaiId: string;
  nama: string;
}) {
  const { submit, status, error } = useApiSubmit({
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

      <ConfirmDialog

        showReason={false}
        title="Hapus pegawai ini?"
        description={`Data "${nama}" akan dihapus. Tindakan ini tidak dapat dibatalkan.`}
        busy={status === "loading"}
        error={error}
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
