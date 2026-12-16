"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { ConfirmDialog } from "@/presentation/components/ui/confirm-action-dialog";
import { togglePegawaiAccountStatusAction } from "./account-actions";

/**
 * Tombol status akun. Menonaktifkan memutus akses login, jadi lewat
 * `ConfirmDialog`; mengaktifkan kembali langsung dikirim.
 */
export function AccountStatusButton({
  pegawaiId,
  userId,
  isActive,
  nama,
  size = "default",
}: {
  pegawaiId: string;
  userId: string;
  isActive: boolean;
  nama: string;
  size?: "default" | "sm";
}) {
  const [error, setError] = useState<string | null>(null);

  const formData = (nextActive: boolean) => {
    const fd = new FormData();
    fd.set("pegawaiId", pegawaiId);
    fd.set("userId", userId);
    fd.set("isActive", nextActive ? "true" : "false");
    return fd;
  };

  if (!isActive) {
    return (
      <form action={() => togglePegawaiAccountStatusAction(formData(true))}>
        <Button type="submit" size={size} variant="outline">
          Aktifkan Akun
        </Button>
      </form>
    );
  }

  return (
    <ConfirmDialog
      variant="destructive"
      showReason={false}
      title="Nonaktifkan akun ini?"
      description={
        <>
          <strong className="text-content-primary">{nama}</strong> tidak bisa
          masuk ke Menara sampai akunnya diaktifkan kembali.
        </>
      }
      confirmLabel="Nonaktifkan"
      busyLabel="Menonaktifkan…"
      error={error}
      onCancel={() => setError(null)}
      onConfirm={async () => {
        setError(null);
        try {
          await togglePegawaiAccountStatusAction(formData(false));
        } catch {
          setError("Gagal menonaktifkan akun. Coba lagi.");
          return false;
        }
      }}
      trigger={
        <Button type="button" size={size} variant="destructive">
          Nonaktifkan Akun
        </Button>
      }
    />
  );
}
