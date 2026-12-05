"use client";

import { Button } from "@/presentation/components/ui/button";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { StatusTiket } from "@/core/services/tiket-transisi";
import type { UbahStatusTiketInput } from "@/shared/validations/layanan.validation";

type StatusTujuan = Exclude<StatusTiket, "TERBUKA">;

// Catatan wajib mengikuti tabel transisi (spec §9.1), dikirim server lewat GetTiket.
const JUDUL_AKSI: Record<
  StatusTujuan,
  { tombol: string; konfirmasi: string; catatan: string | null; destruktif?: true }
> = {
  DIPROSES: {
    tombol: "Proses",
    konfirmasi:
      "Tandai permintaan ini sedang diproses? Tiket tetap terbuka dan dapat dibalas, tetapi pemohon tidak dapat lagi membatalkannya.",
    catatan: null,
  },
  SELESAI: {
    tombol: "Tandai selesai",
    konfirmasi: "Tandai konsultasi ini selesai? Tiket ditutup dan tidak dapat dibalas lagi.",
    // R1: menyelesaikan konsultasi tanpa catatan, seperti sebelumnya.
    catatan: null,
  },
  DIKABULKAN: {
    tombol: "Kabulkan",
    konfirmasi: "Kabulkan permintaan ini? Tiket ditutup dan tidak dapat dibalas lagi.",
    catatan: "Di mana perubahan dilakukan",
  },
  DITERUSKAN: {
    tombol: "Teruskan",
    konfirmasi: "Tandai permintaan ini sudah diteruskan? Tiket ditutup dan tidak dapat dibalas lagi.",
    catatan: "Diteruskan ke siapa dan bagaimana",
  },
  DITOLAK: {
    tombol: "Tolak",
    konfirmasi: "Tolak permintaan ini? Tiket ditutup dan tidak dapat dibalas lagi.",
    catatan: "Alasan penolakan",
    destruktif: true,
  },
  DIBATALKAN: {
    tombol: "Batalkan permintaan",
    konfirmasi: "Batalkan permintaan Anda? Tiket ditutup dan tidak dapat dibalas lagi.",
    catatan: "Catatan (opsional)",
    destruktif: true,
  },
};

function AksiSatu({
  tiketId,
  ke,
  catatanWajib,
}: {
  tiketId: string;
  ke: StatusTujuan;
  catatanWajib: boolean;
}) {
  const { submit, status, error } = useApiSubmit<UbahStatusTiketInput>({
    url: `/api/v1/layanan/tiket/${tiketId}/status`,
    refresh: true,
  });
  const teks = JUDUL_AKSI[ke];
  return (
    <ConfirmDialog
      showReason={catatanWajib || teks.catatan !== null}
      reasonRequired={catatanWajib}
      reasonLabel={teks.catatan ?? undefined}
      reasonPlaceholder=""
      title={teks.konfirmasi}
      confirmLabel={teks.tombol}
      variant={teks.destruktif ? "destructive" : "default"}
      busy={status === "loading"}
      error={error}
      onConfirm={(catatan) => submit(catatan ? { ke, catatan } : { ke })}
      trigger={
        <Button type="button" variant={teks.destruktif ? "outline" : "default"}>
          {teks.tombol}
        </Button>
      }
    />
  );
}

export function AksiStatus({
  tiketId,
  transisi,
}: {
  tiketId: string;
  transisi: Array<{ ke: StatusTiket; catatanWajib: boolean }>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {transisi.map(({ ke, catatanWajib }) =>
        ke === "TERBUKA" ? null : (
          <AksiSatu key={ke} tiketId={tiketId} ke={ke} catatanWajib={catatanWajib} />
        ),
      )}
    </div>
  );
}
