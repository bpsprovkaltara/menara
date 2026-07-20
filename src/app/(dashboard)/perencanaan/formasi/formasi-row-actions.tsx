"use client";

import Link from "next/link";
import { Eye, Pencil, Trash2 } from "lucide-react";
import type { JenisJabatan } from "@/generated/prisma/enums";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { ConfirmDialog } from "@bpsprovkaltara/design-system";
import type { FormasiFormOptions } from "./formasi-form-drawer";
import { FormasiEditDialog } from "./[id]/formasi-edit-form";

const iconBtn =
  "flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-surface-sunken hover:text-content-primary";

export function FormasiRowActions({
  formasiId,
  namaJabatan,
  options,
  defaults,
}: {
  formasiId: string;
  namaJabatan: string;
  options: FormasiFormOptions;
  defaults: {
    satkerId: string;
    namaJabatan: string;
    jenisJabatan: JenisJabatan;
    jenjangJabatanId: string | null;
  };
}) {
  const { submit, status, error } = useApiSubmit({
    url: `/api/v1/formasi-jabatan/${formasiId}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        href={`/perencanaan/formasi/${formasiId}`}
        aria-label="Lihat detail"
        title="Lihat"
        className={iconBtn}
      >
        <Eye className="h-4 w-4" />
      </Link>

      <FormasiEditDialog
        formasiId={formasiId}
        satkerOptions={options.satker}
        jenjangOptions={options.jenjang}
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
            className="flex h-8 w-8 items-center justify-center rounded-lg text-content-secondary transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        }
      />
    </div>
  );
}
