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
  TEKS_SALINAN_SK,
} from "@/shared/constants/layanan";
import { BATAS_TIKET, buatTiketSchema } from "@/shared/validations/layanan.validation";
import { LampiranField, formPesan, galatLampiranKlien } from "../lampiran-field";
import { PilihanRadio } from "../pilihan-radio";

type Jenis = "KONSULTASI" | "PERUBAHAN_DATA" | "SALINAN_SK";

const PILIHAN_JENIS = [
  { value: "KONSULTASI", label: "Konsultasi", keterangan: "Tanya jawab urusan kepegawaian." },
  {
    value: "PERUBAHAN_DATA",
    label: "Permintaan perubahan data",
    keterangan: "Perbaikan presensi atau data kepegawaian Anda.",
  },
  { value: "SALINAN_SK", label: "Permintaan salinan SK", keterangan: "Salinan SK Anda dikirim petugas lewat tiket." },
] as const satisfies ReadonlyArray<{ value: Jenis; label: string; keterangan: string }>;

/** Bentuk masukan `buatTiketSchema` menurut jenis yang dipilih. */
function jenisMasukan(jenis: Jenis, kategori: KategoriPerubahanData): Record<string, string> {
  if (jenis === "KONSULTASI") return { laci: "KONSULTASI" };
  if (jenis === "SALINAN_SK") return { laci: "PERMINTAAN", jenisPermintaan: "SALINAN_SK" };
  return { laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA", kategoriPerubahanData: kategori };
}

export function BuatTiketForm() {
  const router = useRouter();
  const [jenis, setJenis] = useState<Jenis>("KONSULTASI");
  const [kategori, setKategori] = useState<KategoriPerubahanData>("PRESENSI");
  const [judul, setJudul] = useState("");
  const [uraian, setUraian] = useState("");
  const [kirimKeProvinsi, setKirimKeProvinsi] = useState(false);
  const [berkas, setBerkas] = useState<File[]>([]);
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
          const hasil = buatTiketSchema.safeParse({ ...masukan, judul, uraian, kirimKeProvinsi });
          if (!hasil.success) {
            setGalatKlien(hasil.error.issues[0]?.path[0] === "judul" ? `Judul ${BATAS_TIKET.judulMin}–${BATAS_TIKET.judulMaks} karakter.` : `Uraian paling banyak ${BATAS_TIKET.isiMaks} karakter.`);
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
        <PilihanRadio
          legend="Jenis tiket"
          value={jenis}
          onChange={setJenis}
          pilihan={PILIHAN_JENIS}
          disabled={status === "loading"}
        />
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
        <FormField label="Uraian" hint={TEKS_JANGAN_NIP}>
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
