"use client";

import { Checkbox } from "@/presentation/components/ui/checkbox";
import type { PegawaiTerpilih } from "@/presentation/lib/salin-pegawai";
import { lepasPegawai, pilihPegawai, usePegawaiTerpilih } from "./pegawai-terpilih";

/** Centang satu baris daftar pegawai. */
export function PilihPegawai({ pegawai }: { pegawai: PegawaiTerpilih }) {
  const terpilih = usePegawaiTerpilih();
  const dipilih = terpilih.some((p) => p.id === pegawai.id);
  return (
    <Checkbox
      aria-label={`Pilih ${pegawai.nama}`}
      checked={dipilih}
      onCheckedChange={(v) => (v === true ? pilihPegawai([pegawai]) : lepasPegawai([pegawai.id]))}
    />
  );
}

/** Centang semua baris di halaman ini; pilihan dari halaman/pencarian lain tidak tersentuh. */
export function PilihSemuaHalaman({ rows }: { rows: PegawaiTerpilih[] }) {
  const terpilih = usePegawaiTerpilih();
  const ids = new Set(terpilih.map((p) => p.id));
  const jumlah = rows.filter((r) => ids.has(r.id)).length;
  const semua = rows.length > 0 && jumlah === rows.length;
  const sebagian = jumlah > 0 && !semua;
  return (
    <Checkbox
      aria-label="Pilih semua pegawai di halaman ini"
      disabled={rows.length === 0}
      indeterminate={sebagian}
      checked={sebagian ? "indeterminate" : semua}
      // Sebagian tercentang → lengkapi; semua → lepas semua di halaman ini.
      onCheckedChange={() => (semua ? lepasPegawai(rows.map((r) => r.id)) : pilihPegawai(rows))}
    />
  );
}
