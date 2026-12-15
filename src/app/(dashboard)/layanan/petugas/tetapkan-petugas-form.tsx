"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { Label } from "@/presentation/components/ui/label";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { DateInput, SelectInput } from "@/presentation/components/forms/inputs";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";

interface Props {
  satker: Array<{ id: string; nama: string }>;
  pegawai: Array<{ id: string; nama: string; satkerId: string }>;
}

/** Tombol + drawer kanan penetapan, sama dengan form tambah lain; daftar tetap satu tabel ringkas. */
export function TetapkanPetugasForm({ satker, pegawai }: Props) {
  const [buka, setBuka] = useState(false);
  const [satkerId, setSatkerId] = useState("");
  const [pegawaiId, setPegawaiId] = useState("");
  const [tanggalMulai, setMulai] = useState("");
  const [tanggalSelesai, setSelesai] = useState("");
  const { submit, status, error } = useApiSubmit<
    { satkerId: string; pegawaiId: string; tanggalMulai: string; tanggalSelesai: string | null },
    unknown
  >({
    url: "/api/v1/petugas-layanan",
    refresh: true,
    onSuccess: () => {
      setPegawaiId("");
      setBuka(false);
    },
  });

  const opsiPegawai = pegawai.filter((p) => p.satkerId === satkerId);

  return (
    <FormSheet
      title="Tetapkan petugas layanan"
      description="Petugas yang berlaku dapat membaca dan menangani tiket satkernya."
      open={buka}
      onOpenChange={setBuka}
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Tetapkan petugas
        </Button>
      }
    >
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({ satkerId, pegawaiId, tanggalMulai, tanggalSelesai: tanggalSelesai || null });
        }}
      >
        <StatusBanner status={status} error={error} />
        <section className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pl-satker">Satker</Label>
            <SelectInput id="pl-satker" value={satkerId}
              onChange={(e) => { setSatkerId(e.target.value); setPegawaiId(""); }}>
              <option value="">Pilih satker</option>
              {satker.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pl-pegawai">Pegawai</Label>
            <SelectInput id="pl-pegawai" value={pegawaiId} disabled={!satkerId}
              onChange={(e) => setPegawaiId(e.target.value)}>
              <option value="">{satkerId ? "Pilih pegawai" : "Pilih satker dulu"}</option>
              {opsiPegawai.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
            </SelectInput>
          </div>
          {/* DatePicker DS belum menerima id/aria (issue DS #32): grup memberi nama kontrolnya. */}
          <div role="group" aria-labelledby="pl-mulai-label" className="space-y-1.5">
            <Label id="pl-mulai-label" htmlFor="pl-mulai">Tanggal mulai</Label>
            <DateInput id="pl-mulai" value={tanggalMulai} onChange={(e) => setMulai(e.target.value)} />
          </div>
          <div role="group" aria-labelledby="pl-selesai-label" className="space-y-1.5">
            <Label id="pl-selesai-label" htmlFor="pl-selesai">Tanggal selesai (opsional)</Label>
            <DateInput id="pl-selesai" value={tanggalSelesai} onChange={(e) => setSelesai(e.target.value)} />
          </div>
        </section>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={() => setBuka(false)}>
            Batal
          </Button>
          <Button type="submit" disabled={status === "loading" || !satkerId || !pegawaiId || !tanggalMulai}>
            {status === "loading" ? "Menyimpan…" : "Tetapkan"}
          </Button>
        </div>
      </form>
    </FormSheet>
  );
}
