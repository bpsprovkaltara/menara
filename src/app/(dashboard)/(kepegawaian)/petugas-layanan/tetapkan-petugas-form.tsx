"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";

interface Props {
  satker: Array<{ id: string; nama: string }>;
  pegawai: Array<{ id: string; nama: string; satkerId: string }>;
}

const SELECT =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function TetapkanPetugasForm({ satker, pegawai }: Props) {
  const [satkerId, setSatkerId] = useState("");
  const [pegawaiId, setPegawaiId] = useState("");
  const [tanggalMulai, setMulai] = useState("");
  const [tanggalSelesai, setSelesai] = useState("");
  const { submit, status, error } = useApiSubmit<
    { satkerId: string; pegawaiId: string; tanggalMulai: string; tanggalSelesai: string | null },
    unknown
  >({ url: "/api/v1/petugas-layanan", refresh: true, onSuccess: () => setPegawaiId("") });

  const opsiPegawai = pegawai.filter((p) => p.satkerId === satkerId);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit({ satkerId, pegawaiId, tanggalMulai, tanggalSelesai: tanggalSelesai || null });
      }}
    >
      <StatusBanner status={status} error={error} successMessage="Petugas layanan ditetapkan." />
      <div className="grid gap-4 md:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="pl-satker">Satker</Label>
          <select id="pl-satker" className={SELECT} required value={satkerId}
            onChange={(e) => { setSatkerId(e.target.value); setPegawaiId(""); }}>
            <option value="">Pilih satker</option>
            {satker.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pl-pegawai">Pegawai</Label>
          <select id="pl-pegawai" className={SELECT} required value={pegawaiId} disabled={!satkerId}
            onChange={(e) => setPegawaiId(e.target.value)}>
            <option value="">{satkerId ? "Pilih pegawai" : "Pilih satker dulu"}</option>
            {opsiPegawai.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pl-mulai">Tanggal mulai</Label>
          <Input id="pl-mulai" type="date" required value={tanggalMulai} onChange={(e) => setMulai(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pl-selesai">Tanggal selesai (opsional)</Label>
          <Input id="pl-selesai" type="date" value={tanggalSelesai} onChange={(e) => setSelesai(e.target.value)} />
        </div>
      </div>
      <Button type="submit" disabled={status === "loading"}>
        {status === "loading" ? "Menyimpan…" : "Tetapkan"}
      </Button>
    </form>
  );
}
