"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

/**
 * Hapus pegawai — soft delete lewat DELETE /api/v1/pegawai/{id}.
 *
 * Konfirmasi ketik-NIP: `onConfirm` yang mengembalikan `false` menahan dialog
 * tetap terbuka, jadi NIP tidak cocok maupun API gagal sama-sama menampilkan
 * pesan alih-alih menutup diam-diam.
 */
export function HapusPegawai({
  pegawaiId,
  nama,
  nip,
}: {
  pegawaiId: string;
  nama: string;
  nip: string;
}) {
  const router = useRouter();
  const [cocokError, setCocokError] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/pegawai/${pegawaiId}`,
    method: "DELETE",
    onSuccess: () => router.push("/pegawai"),
  });

  return (
    <ConfirmDialog
      variant="destructive"
      title="Hapus pegawai dari sistem?"
      description={
        <>
          <strong className="text-content-primary">{nama}</strong> akan hilang
          dari semua daftar aktif dan dikirim sebagai tombstone ke sistem yang
          menyinkron data pegawai. Data historis (PAK, mutasi, penugasan) tetap
          tersimpan dan tidak ikut terhapus.
        </>
      }
      showReason
      reasonRequired
      reasonLabel={`Ketik NIP ${nip} untuk konfirmasi`}
      // Placeholder sengaja tidak mengulang NIP: label sudah membawanya, dan
      // NIP asli di dalam field bikin kolom terlihat seolah sudah terisi.
      reasonPlaceholder="Ketik ulang NIP di sini"
      confirmLabel="Hapus dari daftar aktif"
      busyLabel="Menghapus…"
      busy={status === "loading"}
      error={cocokError ?? error}
      onConfirm={async (reason) => {
        if (reason.replace(/\s/g, "") !== nip) {
          setCocokError("NIP tidak cocok. Salin NIP dari bagian Identitas.");
          return false;
        }
        setCocokError(null);
        // Gagal → kembalikan false supaya dialog menahan pesan error-nya.
        return (await submit({})) ? undefined : false;
      }}
      trigger={
        <Button
          variant="danger-outline"
          size="sm"
          iconLeft={<Trash2 className="h-4 w-4" />}
        >
          Hapus pegawai
        </Button>
      }
    />
  );
}
