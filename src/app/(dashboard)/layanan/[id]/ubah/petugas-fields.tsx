"use client";

import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { DateInput, SelectInput, Textarea, TextInput } from "@/presentation/components/forms/inputs";
import {
  BATAS_SURAT_TUGAS as B,
  SEBUTAN_PENANDATANGAN,
  type SebutanPenandatangan,
  type SuratTugasTermuat,
} from "@/core/services/surat-tugas";
import { PegawaiSearch, type PegawaiSearchOption } from "../../pegawai-search";

/** Isian sisi petugas (spec §8.2). `mengingat`: satu butir per baris. */
export interface NilaiPetugas {
  menimbang: string;
  mengingat: string;
  nomor: string;
  tanggalSurat: string;
  penandatanganPegawaiId: string | null;
  penandatanganSebutan: SebutanPenandatangan | "";
}

export const keNilaiPetugas = (s: SuratTugasTermuat): NilaiPetugas => ({
  menimbang: s.menimbang,
  mengingat: s.mengingat.join("\n"),
  nomor: s.nomor ?? "",
  tanggalSurat: s.tanggalSurat ?? "",
  penandatanganPegawaiId: s.penandatanganPegawaiId,
  penandatanganSebutan: s.penandatanganSebutan ?? "",
});

export const dariNilaiPetugas = (n: NilaiPetugas) => ({
  menimbang: n.menimbang,
  mengingat: n.mengingat.split("\n").map((b) => b.trim()).filter(Boolean),
  nomor: n.nomor,
  tanggalSurat: n.tanggalSurat,
  penandatanganPegawaiId: n.penandatanganPegawaiId,
  penandatanganSebutan: n.penandatanganPegawaiId ? n.penandatanganSebutan || null : null,
});

export function PetugasFields({
  nilai,
  onChange,
  opsiPegawai,
  disabled,
}: {
  nilai: NilaiPetugas;
  onChange: (nilai: NilaiPetugas) => void;
  opsiPegawai: PegawaiSearchOption[];
  disabled?: boolean;
}) {
  const ubah = (sebagian: Partial<NilaiPetugas>) => onChange({ ...nilai, ...sebagian });
  const dipilih = opsiPegawai.find((o) => o.value === nilai.penandatanganPegawaiId);

  return (
    <fieldset className="space-y-4 rounded-lg border border-border p-3" disabled={disabled}>
      <legend className="px-1 text-sm font-medium">Naskah (petugas)</legend>
      <FormField label="Menimbang" required hint="Bawaan disalin ke tiket ini; sunting bila perlu.">
        <Textarea rows={3} maxLength={B.menimbangMaks} value={nilai.menimbang} onChange={(e) => ubah({ menimbang: e.target.value })} />
      </FormField>
      <FormField label="Mengingat" hint="Satu butir per baris. Rujukan dari pemohon ditambahkan otomatis sebagai butir terakhir.">
        <Textarea rows={4} value={nilai.mengingat} onChange={(e) => ubah({ mengingat: e.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Nomor surat" hint="Ketik dari buku surat dinas.">
          <TextInput maxLength={B.nomorMaks} value={nilai.nomor} onChange={(e) => ubah({ nomor: e.target.value })} />
        </FormField>
        <div role="group" aria-label="Tanggal surat">
          <FormField label="Tanggal surat">
            <DateInput value={nilai.tanggalSurat} onChange={(e) => ubah({ tanggalSurat: e.target.value })} />
          </FormField>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Penandatangan</p>
        {dipilih ? (
          <div className="flex flex-wrap items-end gap-3">
            <p className="text-sm">{dipilih.label}</p>
            <FormField label="Sebutan" required>
              <SelectInput
                value={nilai.penandatanganSebutan}
                onChange={(e) => ubah({ penandatanganSebutan: e.target.value as SebutanPenandatangan | "" })}
              >
                <option value="">Pilih sebutan</option>
                {SEBUTAN_PENANDATANGAN.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <Button type="button" variant="outline" size="sm" onClick={() => ubah({ penandatanganPegawaiId: null, penandatanganSebutan: "" })}>
              Pakai kepala satker
            </Button>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Bawaan: kepala satker tiket ini. Pilih pegawai lain bila ditandatangani sebagai Plh. atau Plt.
            </p>
            <PegawaiSearch
              options={opsiPegawai}
              excludeIds={[]}
              onSelect={(id) => ubah({ penandatanganPegawaiId: id, penandatanganSebutan: "Plh." })}
            />
          </>
        )}
      </div>
    </fieldset>
  );
}
