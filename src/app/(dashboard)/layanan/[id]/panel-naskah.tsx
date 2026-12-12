"use client";

import { Download, Lock, LockOpen } from "lucide-react";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { Button } from "@/presentation/components/ui/button";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import { UnggahFinal } from "./unggah-final";
import { rentangTanggal, type SebutanPenandatangan } from "@/core/services/surat-tugas";

/** Sisi petugas surat tugas: isian nomor, penandatangan, kunci, dan unduh DOCX (spec §8.2–8.4). */
export function PanelNaskah({
  tiketId,
  nomor,
  tanggalSurat,
  penandatangan,
  terkunci,
  bolehUbah,
}: {
  tiketId: string;
  nomor: string | null;
  tanggalSurat: string | null;
  penandatangan: { nama: string | null; sebutan: SebutanPenandatangan | null } | null;
  terkunci: boolean;
  bolehUbah: boolean;
}) {
  const url = `/api/v1/layanan/tiket/${tiketId}/surat-tugas`;
  const kunci = useApiSubmit<void>({ url: `${url}/kunci`, method: "POST", refresh: true });
  const buka = useApiSubmit<void>({ url: `${url}/kunci`, method: "DELETE", refresh: true });
  const galat = kunci.error ?? buka.error;
  const sibuk = kunci.status === "loading" || buka.status === "loading";

  const ttd = penandatangan?.nama
    ? `${penandatangan.sebutan ? `${penandatangan.sebutan} ` : ""}${penandatangan.nama}`
    : "Kepala satker (belum ditetapkan)";
  const bidang: Array<[string, string]> = [
    ["Tahap", terkunci ? "Siap ditandatangani" : "Sedang disiapkan"],
    ["Nomor surat", nomor ?? "Belum diisi"],
    ["Tanggal surat", tanggalSurat ? rentangTanggal(tanggalSurat, tanggalSurat) : "Belum diisi"],
    ["Penandatangan", ttd],
  ];

  return (
    <SectionCard
      title="Naskah surat tugas"
      action={
        <div className="flex flex-wrap gap-2">
          {bolehUbah && (
            <AppLinkButton href={`/layanan/${tiketId}/ubah`} variant="outline" size="sm">
              Sunting naskah
            </AppLinkButton>
          )}
          <Button asChild variant="outline" size="sm">
            <a href={`${url}/docx`} download>
              <Download className="h-4 w-4" aria-hidden /> Unduh DOCX
            </a>
          </Button>
          {terkunci ? (
            <Button type="button" variant="outline" size="sm" disabled={sibuk} onClick={() => void buka.submit()}>
              <LockOpen className="h-4 w-4" aria-hidden /> Buka kunci
            </Button>
          ) : (
            <Button type="button" size="sm" disabled={sibuk} onClick={() => void kunci.submit()}>
              <Lock className="h-4 w-4" aria-hidden /> Siapkan untuk tanda tangan
            </Button>
          )}
        </div>
      }
    >
      <div aria-live="polite">
        <StatusBanner status={galat ? "error" : "idle"} error={galat} />
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
        {bidang.map(([label, isi]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words">{isi}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        {terkunci
          ? "Data orang dan penandatangan dibekukan. Buka kunci untuk memperbaiki; kunci lagi memperbarui data pegawai."
          : "Mengunci membekukan data pegawai dan penandatangan serta mencatat nomor di percakapan."}{" "}
        Menara hanya menghasilkan DOCX; penyuntingan, tanda tangan, dan PDF dilakukan di luar Menara.
      </p>
      {terkunci && <UnggahFinal tiketId={tiketId} />}
    </SectionCard>
  );
}
