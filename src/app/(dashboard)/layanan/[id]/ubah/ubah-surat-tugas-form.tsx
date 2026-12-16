"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import {
  untukBawaan,
  type IsianPetugas,
  type IsianSuratTugas,
  type SuratTugasRow,
  type SuratTugasTermuat,
} from "@/core/services/surat-tugas";
import { suratTugasPetugasSchema } from "@/shared/validations/surat-tugas.validation";
import { SuratTugasFields, periksaFormSurat, type NilaiFormSurat } from "../../surat-tugas-fields";
import type { PegawaiSearchOption } from "../../pegawai-search";
import { PetugasFields, dariNilaiPetugas, keNilaiPetugas } from "./petugas-fields";

function keForm(s: SuratTugasRow): NilaiFormSurat {
  const bawaan = untukBawaan(s.kegiatan, s.lokasi, s.tanggalMulai, s.tanggalSelesai);
  return {
    kegiatan: s.kegiatan,
    lokasi: s.lokasi,
    tanggalMulai: s.tanggalMulai,
    tanggalSelesai: s.tanggalSelesai,
    untuk: s.untuk === bawaan ? null : s.untuk,
    rujukanPengirim: s.rujukanPengirim ?? "",
    rujukanNomor: s.rujukanNomor ?? "",
    rujukanTanggal: s.rujukanTanggal ?? "",
    penerima: s.penerima.map((p) =>
      p.jenis === "PEGAWAI"
        ? { jenis: "PEGAWAI", pegawaiId: p.pegawaiId!, nama: p.nama }
        : { jenis: "MITRA", nama: p.nama, posisi: p.jabatan, sobatId: p.nomorInduk ?? "" },
    ),
    drafMitra: { nama: "", posisi: "", sobatId: "" },
  };
}

export function UbahSuratTugasForm({
  tiketId,
  awal,
  opsiPegawai,
  sebagaiPetugas = false,
}: {
  tiketId: string;
  awal: SuratTugasRow | SuratTugasTermuat;
  opsiPegawai: PegawaiSearchOption[];
  /** Petugas penjawab selagi DIPROSES: isian naskah ikut dikirim ke route petugas. */
  sebagaiPetugas?: boolean;
}) {
  const router = useRouter();
  const [nilai, setNilai] = useState(() => keForm(awal));
  const [petugas, setPetugas] = useState(() => keNilaiPetugas(awal as SuratTugasTermuat));
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<IsianSuratTugas | IsianPetugas>({
    url: `/api/v1/layanan/tiket/${tiketId}/surat-tugas${sebagaiPetugas ? "/petugas" : ""}`,
    method: "PATCH",
    refresh: true,
    onSuccess: () => router.push(`/layanan/${tiketId}`),
  });

  return (
    <SectionCard title="Data surat tugas">
      <form
        noValidate
        className="max-w-2xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const isian = periksaFormSurat(nilai);
          if (!isian.ok) return setGalatKlien(isian.pesan);
          if (!sebagaiPetugas) {
            setGalatKlien(null);
            return void submit(isian.data);
          }
          const lengkap = suratTugasPetugasSchema.safeParse({ ...isian.data, ...dariNilaiPetugas(petugas) });
          setGalatKlien(lengkap.success ? null : (lengkap.error.issues[0]?.message ?? "Periksa isian naskah."));
          if (lengkap.success) void submit(lengkap.data);
        }}
      >
        <div aria-live="polite">
          <StatusBanner status={galatKlien ? "error" : status} error={galatKlien ?? error} successMessage="Perubahan tersimpan." />
        </div>
        <SuratTugasFields
          nilai={nilai}
          onChange={setNilai}
          opsiPegawai={opsiPegawai}
          disabled={status === "loading"}
        />
        {sebagaiPetugas && (
          <PetugasFields nilai={petugas} onChange={setPetugas} opsiPegawai={opsiPegawai} disabled={status === "loading"} />
        )}
        <div className="flex flex-wrap gap-2">
          <SubmitButton isSubmitting={status === "loading"}>Simpan perubahan</SubmitButton>
          <AppLinkButton href={`/layanan/${tiketId}`} variant="outline">
            Batal
          </AppLinkButton>
        </div>
      </form>
    </SectionCard>
  );
}
