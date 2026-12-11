"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { DateInput, Textarea, TextInput } from "@/presentation/components/forms/inputs";
import {
  BATAS_SURAT_TUGAS as B,
  untukBawaan,
  type IsianSuratTugas,
} from "@/core/services/surat-tugas";
import { suratTugasSchema } from "@/shared/validations/surat-tugas.validation";
import { ImporMitra, type MitraImpor } from "./impor-mitra";
import { PegawaiSearch, type PegawaiSearchOption } from "./pegawai-search";

export type PenerimaForm =
  /** `nama` hanya untuk tampilan; yang dikirim hanya `pegawaiId`. */
  | { jenis: "PEGAWAI"; pegawaiId: string; nama: string }
  | { jenis: "MITRA"; nama: string; posisi: string; sobatId: string };

const MITRA_KOSONG = { nama: "", posisi: "", sobatId: "" };

export interface NilaiFormSurat {
  kegiatan: string;
  lokasi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  /** `null` = mengikuti kalimat bawaan dari kegiatan, lokasi, dan tanggal. */
  untuk: string | null;
  rujukanPengirim: string;
  rujukanNomor: string;
  rujukanTanggal: string;
  penerima: PenerimaForm[];
  drafMitra: typeof MITRA_KOSONG;
}

export const NILAI_SURAT_KOSONG: NilaiFormSurat = {
  kegiatan: "",
  lokasi: "",
  tanggalMulai: "",
  tanggalSelesai: "",
  untuk: null,
  rujukanPengirim: "",
  rujukanNomor: "",
  rujukanTanggal: "",
  penerima: [],
  drafMitra: MITRA_KOSONG,
};

const untukTampil = (v: NilaiFormSurat) =>
  v.untuk ?? untukBawaan(v.kegiatan, v.lokasi, v.tanggalMulai, v.tanggalSelesai);

/** Validasi dengan schema yang sama dengan route. */
export function periksaFormSurat(
  v: NilaiFormSurat,
): { ok: true; data: IsianSuratTugas } | { ok: false; pesan: string } {
  const { drafMitra, ...isian } = v;
  if (Object.values(drafMitra).some((s) => s.trim())) {
    return { ok: false, pesan: "Tekan “Tambah mitra” atau kosongkan isian mitra." };
  }
  const hasil = suratTugasSchema.safeParse({
    ...isian,
    untuk: untukTampil(v),
    penerima: v.penerima.map((p) =>
      p.jenis === "PEGAWAI" ? { jenis: p.jenis, pegawaiId: p.pegawaiId } : p,
    ),
  });
  return hasil.success
    ? { ok: true, data: hasil.data }
    : { ok: false, pesan: hasil.error.issues[0]?.message ?? "Periksa isian surat tugas." };
}

export function SuratTugasFields({
  nilai,
  onChange,
  opsiPegawai,
  disabled,
}: {
  nilai: NilaiFormSurat;
  onChange: (nilai: NilaiFormSurat) => void;
  opsiPegawai: PegawaiSearchOption[];
  disabled?: boolean;
}) {
  const [galatMitra, setGalatMitra] = useState<string | null>(null);
  const ubah = (sebagian: Partial<NilaiFormSurat>) => onChange({ ...nilai, ...sebagian });
  const ubahDraf = (sebagian: Partial<typeof MITRA_KOSONG>) =>
    ubah({ drafMitra: { ...nilai.drafMitra, ...sebagian } });
  const labelPegawai = new Map(opsiPegawai.map((o) => [o.value, o.label]));
  const penuh = nilai.penerima.length >= B.penerimaMaks;

  const geser = (dari: number, ke: number) => {
    const penerima = [...nilai.penerima];
    [penerima[dari], penerima[ke]] = [penerima[ke], penerima[dari]];
    ubah({ penerima });
  };

  const tambahMitra = () => {
    const hasil = suratTugasSchema.shape.penerima.element.safeParse({ jenis: "MITRA", ...nilai.drafMitra });
    if (!hasil.success) {
      setGalatMitra(hasil.error.issues[0]?.message ?? "Periksa isian mitra.");
      return;
    }
    setGalatMitra(null);
    ubah({ penerima: [...nilai.penerima, { jenis: "MITRA", ...nilai.drafMitra }], drafMitra: MITRA_KOSONG });
  };
  const tambahImpor = (baris: MitraImpor[]) =>
    ubah({
      penerima: [
        ...nilai.penerima,
        ...baris.map((b) => ({ jenis: "MITRA" as const, nama: b.nama, posisi: b.posisi, sobatId: b.sobatId ?? "" })),
      ],
    });
  // Enter pada isian mitra menambah mitra, bukan mengirim seluruh form.
  const enterMitra = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    tambahMitra();
  };

  const tanggal = (label: string, nama: "tanggalMulai" | "tanggalSelesai" | "rujukanTanggal") => (
    <div role="group" aria-label={label}>
      <FormField label={label} required={nama !== "rujukanTanggal"}>
        <DateInput value={nilai[nama]} onChange={(e) => ubah({ [nama]: e.target.value })} disabled={disabled} />
      </FormField>
    </div>
  );

  return (
    <div className="space-y-4">
      <FormField label="Kegiatan" required>
        <TextInput required disabled={disabled} maxLength={B.kegiatanMaks} value={nilai.kegiatan} onChange={(e) => ubah({ kegiatan: e.target.value })} />
      </FormField>
      <FormField label="Lokasi" required>
        <TextInput required disabled={disabled} maxLength={B.lokasiMaks} value={nilai.lokasi} onChange={(e) => ubah({ lokasi: e.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        {tanggal("Tanggal mulai", "tanggalMulai")}
        {tanggal("Tanggal selesai", "tanggalSelesai")}
      </div>
      <FormField label="Untuk" required hint="Terisi otomatis dari kegiatan, lokasi, dan tanggal; boleh diubah.">
        <Textarea required disabled={disabled} rows={3} maxLength={B.untukMaks} value={untukTampil(nilai)} onChange={(e) => ubah({ untuk: e.target.value })} />
      </FormField>

      <fieldset className="space-y-3 rounded-lg border border-border p-3">
        <legend className="px-1 text-sm font-medium">Rujukan (opsional)</legend>
        <p className="text-xs text-muted-foreground">
          Surat undangan atau dasar penugasan. Isi ketiganya atau kosongkan semua.
        </p>
        <FormField label="Pengirim rujukan">
          <TextInput disabled={disabled} maxLength={B.rujukanPengirimMaks} value={nilai.rujukanPengirim} onChange={(e) => ubah({ rujukanPengirim: e.target.value })} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Nomor rujukan">
            <TextInput disabled={disabled} maxLength={B.rujukanNomorMaks} value={nilai.rujukanNomor} onChange={(e) => ubah({ rujukanNomor: e.target.value })} />
          </FormField>
          {tanggal("Tanggal rujukan", "rujukanTanggal")}
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-lg border border-border p-3" disabled={disabled}>
        <legend className="px-1 text-sm font-medium">Yang ditugaskan</legend>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {nilai.penerima.length} dari paling banyak {B.penerimaMaks} orang, berurutan seperti di surat.
        </p>
        {nilai.penerima.length > 0 && (
          <ol className="space-y-2">
            {nilai.penerima.map((p, i) => {
              const nama =
                p.jenis === "MITRA"
                  ? `${p.nama} · Mitra, ${p.posisi}${p.sobatId ? ` · SOBAT ID ${p.sobatId}` : ""}`
                  : (labelPegawai.get(p.pegawaiId) ?? `${p.nama} (tidak aktif, hapus sebelum menyimpan)`);
              return (
                <li
                  key={p.jenis === "PEGAWAI" ? p.pegawaiId : `mitra-${i}`}
                  className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-sm"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {i + 1}. {nama}
                  </span>
                  <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => geser(i, i - 1)} aria-label={`Naikkan ${p.nama}`}>
                    <ArrowUp className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" disabled={i === nilai.penerima.length - 1} onClick={() => geser(i, i + 1)} aria-label={`Turunkan ${p.nama}`}>
                    <ArrowDown className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => ubah({ penerima: nilai.penerima.filter((_, j) => j !== i) })} aria-label={`Hapus ${p.nama}`}>
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ol>
        )}
        {!penuh && (
          <>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Tambah pegawai</p>
              <PegawaiSearch
                options={opsiPegawai}
                excludeIds={nilai.penerima.flatMap((p) => (p.jenis === "PEGAWAI" ? [p.pegawaiId] : []))}
                onSelect={(id) =>
                  ubah({
                    penerima: [...nilai.penerima, { jenis: "PEGAWAI", pegawaiId: id, nama: labelPegawai.get(id) ?? "" }],
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Tambah mitra</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div aria-live="polite">
                  <FormField label="Nama mitra" error={galatMitra ?? undefined}>
                    <TextInput maxLength={B.namaMaks} value={nilai.drafMitra.nama} onChange={(e) => ubahDraf({ nama: e.target.value })} onKeyDown={enterMitra} />
                  </FormField>
                </div>
                <FormField label="Posisi">
                  <TextInput maxLength={B.jabatanMaks} value={nilai.drafMitra.posisi} onChange={(e) => ubahDraf({ posisi: e.target.value })} onKeyDown={enterMitra} />
                </FormField>
                <FormField label="SOBAT ID (opsional)">
                  <TextInput inputMode="numeric" maxLength={B.nomorIndukMaks} value={nilai.drafMitra.sobatId} onChange={(e) => ubahDraf({ sobatId: e.target.value })} onKeyDown={enterMitra} />
                </FormField>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={tambahMitra}>
                Tambah mitra
              </Button>
            </div>
            <ImporMitra
              sudahAda={new Set(nilai.penerima.flatMap((p) => (p.jenis === "MITRA" && p.sobatId ? [p.sobatId] : [])))}
              sisa={B.penerimaMaks - nilai.penerima.length}
              onTambah={tambahImpor}
              disabled={disabled}
            />
          </>
        )}
      </fieldset>
    </div>
  );
}
