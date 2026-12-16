"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/presentation/components/ui/button";
import { SectionCard } from "@/presentation/components/patterns/section-card";
import { FormField } from "@/presentation/components/forms/FormField";
import { Checkbox, Textarea, TextInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { KategoriPerubahanData } from "@/core/services/tiket-transisi";
import {
  PILIHAN_KATEGORI,
  TEKS_CUTI,
  TEKS_JANGAN_NIP,
  TEKS_KIRIM_PROVINSI,
  TEKS_PEMBACA_TIKET,
  TEKS_PRESENSI,
  TEKS_PERMINTAAN_SK,
  TEKS_SALINAN_SK,
  TEKS_SURAT_TUGAS,
} from "@/shared/constants/layanan";
import { BATAS_TIKET, buatTiketSchema } from "@/shared/validations/layanan.validation";
import { LampiranField, formPesan, galatLampiranKlien } from "../lampiran-field";
import { PilihanRadio } from "../pilihan-radio";
import { NILAI_SURAT_KOSONG, SuratTugasFields, periksaFormSurat } from "../surat-tugas-fields";
import type { PegawaiSearchOption } from "../pegawai-search";
import { PilihanJenisTiket, type JenisTiketForm } from "./pilihan-jenis-tiket";

/** Bentuk masukan `buatTiketSchema` menurut jenis yang dipilih. */
function jenisMasukan(jenis: JenisTiketForm, kategori: KategoriPerubahanData): Record<string, string> {
  if (jenis === "KONSULTASI") return { laci: "KONSULTASI" };
  if (jenis === "SALINAN_SK" || jenis === "PERMINTAAN_SK" || jenis === "SURAT_TUGAS") {
    return { laci: "PERMINTAAN", jenisPermintaan: jenis };
  }
  return { laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA", kategoriPerubahanData: kategori };
}

export function BuatTiketForm({ opsiPegawai }: { opsiPegawai: PegawaiSearchOption[] }) {
  const router = useRouter();
  const [jenis, setJenis] = useState<JenisTiketForm>("KONSULTASI");
  const [kategori, setKategori] = useState<KategoriPerubahanData>("PRESENSI");
  const [judul, setJudul] = useState("");
  const [uraian, setUraian] = useState("");
  const [kirimKeProvinsi, setKirimKeProvinsi] = useState(false);
  const [berkas, setBerkas] = useState<File[]>([]);
  const [surat, setSurat] = useState(NILAI_SURAT_KOSONG);
  const [galatKlien, setGalatKlien] = useState<string | null>(null);
  const { submit, status, error } = useApiSubmit<FormData, { id: string }>({
    url: "/api/v1/layanan/tiket",
    onSuccess: (data) => router.push(`/layanan/${data.id}`),
  });

  return (
    <SectionCard title="Tiket baru">
      <form
        noValidate
        className="max-w-2xl space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const masukan = jenisMasukan(jenis, kategori);
          if (jenis === "SURAT_TUGAS") {
            const isian = periksaFormSurat(surat);
            const galat = !isian.ok
              ? isian.pesan
              : uraian.trim().length > BATAS_TIKET.isiMaks
                ? `Uraian paling banyak ${BATAS_TIKET.isiMaks} karakter.`
                : galatLampiranKlien(berkas);
            setGalatKlien(galat);
            if (galat || !isian.ok) return;
            void submit(
              formPesan(
                {
                  ...masukan,
                  uraian: uraian.trim(),
                  kirimKeProvinsi: String(kirimKeProvinsi),
                  suratTugas: JSON.stringify(isian.data),
                },
                berkas,
              ),
            );
            return;
          }
          const hasil = buatTiketSchema.safeParse({ ...masukan, judul, uraian, kirimKeProvinsi });
          if (!hasil.success || !("judul" in hasil.data)) {
            setGalatKlien(hasil.error?.issues[0]?.path[0] === "judul" ? `Judul ${BATAS_TIKET.judulMin}–${BATAS_TIKET.judulMaks} karakter.` : `Uraian paling banyak ${BATAS_TIKET.isiMaks} karakter.`);
            return;
          }
          const galat =
            !hasil.data.uraian && berkas.length === 0
              ? "Tulis uraian atau lampirkan berkas."
              : galatLampiranKlien(berkas);
          if (galat) {
            setGalatKlien(galat);
            return;
          }
          setGalatKlien(null);
          void submit(
            formPesan(
              {
                ...masukan,
                judul: hasil.data.judul,
                uraian: hasil.data.uraian ?? "",
                kirimKeProvinsi: String(hasil.data.kirimKeProvinsi),
              },
              berkas,
            ),
          );
        }}
      >
        <div aria-live="polite">
          <StatusBanner status={galatKlien ? "error" : status} error={galatKlien ?? error} successMessage="Tiket terkirim." />
        </div>
        <p className="text-sm text-muted-foreground">{TEKS_CUTI}</p>
        <PilihanJenisTiket value={jenis} onChange={setJenis} disabled={status === "loading"} />
        {jenis === "PERUBAHAN_DATA" && (
          <div className="space-y-1">
            <PilihanRadio
              legend="Kategori"
              value={kategori}
              onChange={setKategori}
              pilihan={PILIHAN_KATEGORI}
              disabled={status === "loading"}
            />
            {kategori === "PRESENSI" && (
              <p className="text-xs text-muted-foreground">{TEKS_PRESENSI}</p>
            )}
          </div>
        )}
        {jenis === "SALINAN_SK" && (
          <p className="text-xs text-muted-foreground">{TEKS_SALINAN_SK}</p>
        )}
        {jenis === "PERMINTAAN_SK" && (
          <p className="text-xs text-muted-foreground">{TEKS_PERMINTAAN_SK}</p>
        )}
        {jenis === "SURAT_TUGAS" ? (
          <>
            <p className="text-xs text-muted-foreground">{TEKS_SURAT_TUGAS}</p>
            <SuratTugasFields
              nilai={surat}
              onChange={setSurat}
              opsiPegawai={opsiPegawai}
              disabled={status === "loading"}
            />
          </>
        ) : (
          <FormField label="Judul" required>
            <TextInput
              aria-label="Judul"
              required
              minLength={BATAS_TIKET.judulMin}
              maxLength={BATAS_TIKET.judulMaks}
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
            />
          </FormField>
        )}
        <FormField label={jenis === "SURAT_TUGAS" ? "Uraian (opsional)" : "Uraian"} hint={TEKS_JANGAN_NIP}>
          <Textarea
            aria-label="Uraian"
            rows={6}
            maxLength={BATAS_TIKET.isiMaks}
            value={uraian}
            onChange={(e) => setUraian(e.target.value)}
          />
        </FormField>
        <LampiranField berkas={berkas} onChange={setBerkas} disabled={status === "loading"} />
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{TEKS_PEMBACA_TIKET}</p>
          <Checkbox
            label="Kirim ke provinsi"
            checked={kirimKeProvinsi}
            onChange={(e) => setKirimKeProvinsi(e.target.checked)}
          />
          <p className="text-xs text-muted-foreground">{TEKS_KIRIM_PROVINSI}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={status === "loading"}
            onClick={() => router.push("/layanan")}
          >
            Batal
          </Button>
          <SubmitButton isSubmitting={status === "loading"}>Kirim</SubmitButton>
        </div>
      </form>
    </SectionCard>
  );
}
