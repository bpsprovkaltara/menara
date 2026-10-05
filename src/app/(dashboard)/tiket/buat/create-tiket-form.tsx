"use client";

import { useState } from "react";
import { Card, CardContent } from "@bpsprovkaltara/design-system";
import { FormField } from "@/presentation/components/forms/FormField";
import { TextInput, Textarea, SelectInput } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { KategoriTiket, JenisPengajuanKepegawaian } from "@/generated/prisma/enums";
import { KATEGORI_TIKET_LABELS, JENIS_PENGAJUAN_LABELS } from "@/shared/constants/tiket";

// Untuk kategori "Pengajuan Kepegawaian", tidak ada input Judul terpisah —
// label jenis pengajuan yang dipilih dipakai otomatis sebagai judul tiket.

interface TiketDTO {
  id: string;
  kode: string;
}

export function CreateTiketForm() {
  const [kategori, setKategori] = useState<KategoriTiket>("TANYA_JAWAB");
  const [jenisPengajuan, setJenisPengajuan] = useState<JenisPengajuanKepegawaian | "">("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");

  const isPengajuanKepegawaian = kategori === "PENGAJUAN_NOMOR_SURAT";

  const { submit, status, error } = useApiSubmit<
    {
      kategori: KategoriTiket;
      jenisPengajuan?: JenisPengajuanKepegawaian;
      judul: string;
      deskripsi: string;
    },
    TiketDTO
  >({
    url: "/api/v1/tiket",
    method: "POST",
    onSuccess: (data) => {
      // Arahkan ke detail tiket yang baru dibuat.
      window.location.href = `/tiket/${data.id}`;
    },
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const judulAkhir =
      isPengajuanKepegawaian && jenisPengajuan
        ? JENIS_PENGAJUAN_LABELS[jenisPengajuan]
        : judul;

    await submit({
      kategori,
      ...(isPengajuanKepegawaian && jenisPengajuan
        ? { jenisPengajuan }
        : {}),
      judul: judulAkhir,
      deskripsi,
    });
  }

  return (
    <Card className="max-w-xl overflow-hidden rounded-2xl border-border-subtle shadow-elevation-1">
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <StatusBanner status={status} error={error} successMessage="Tiket berhasil dibuat." />

          <FormField label="Kategori" required>
            <SelectInput
              value={kategori}
              onChange={(e) => {
                setKategori(e.target.value as KategoriTiket);
                setJenisPengajuan(""); // reset saat kategori diganti
              }}
            >
              {Object.entries(KATEGORI_TIKET_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          {isPengajuanKepegawaian ? (
            <FormField label="Jenis Pengajuan" required>
              <SelectInput
                value={jenisPengajuan}
                onChange={(e) =>
                  setJenisPengajuan(e.target.value as JenisPengajuanKepegawaian)
                }
              >
                <option value="" disabled>
                  Pilih jenis pengajuan
                </option>
                {Object.entries(JENIS_PENGAJUAN_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          ) : null}

          {kategori === "SAPA_SDM" ? (
            <p className="text-xs text-muted-foreground">
              Isi tiket kategori ini bersifat rahasia — hanya dapat dilihat oleh
              Anda dan petugas Biro SDM yang berwenang.
            </p>
          ) : null}

          {!isPengajuanKepegawaian ? (
            <FormField label="Judul" required>
              <TextInput
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Ringkasan singkat kebutuhan Anda"
                maxLength={255}
              />
            </FormField>
          ) : null}

          <FormField label="Deskripsi" required>
            <Textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan detail pertanyaan atau permintaan Anda"
              rows={5}
              maxLength={5000}
            />
          </FormField>

          <SubmitButton isSubmitting={status === "loading"}>
            Kirim Tiket
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
