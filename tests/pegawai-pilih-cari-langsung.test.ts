import { describe, expect, it } from "bun:test";
import type { PegawaiTerpilih } from "@/presentation/lib/salin-pegawai";
import { harusCariLangsung } from "@/presentation/components/patterns/list-toolbar";
import {
  daftarTerpilih,
  kosongkanPilihan,
  lepasPegawai,
  pilihPegawai,
} from "../src/app/(dashboard)/(kepegawaian)/pegawai/pegawai-terpilih";

/** Data sintetis, bukan pegawai nyata. */
const baris = (id: string, nama: string): PegawaiTerpilih => ({
  id,
  nama,
  nip: "199001012015011001",
  username: null,
  jabatan: "Statistisi",
  satker: "BPS Uji",
  golongan: "III/a",
});
const sari = baris("pg-1", "Sari Dewi");
const budi = baris("pg-2", "Budi Santoso");

describe("pilihan pegawai (lintas halaman/pencarian)", () => {
  it("urutan mengikuti urutan dipilih, tanpa duplikat; lepas & kosongkan", () => {
    kosongkanPilihan();
    pilihPegawai([budi]);
    pilihPegawai([sari, budi]);
    expect(daftarTerpilih().map((p) => p.id)).toEqual(["pg-2", "pg-1"]);
    lepasPegawai(["pg-2"]);
    expect(daftarTerpilih().map((p) => p.id)).toEqual(["pg-1"]);
    kosongkanPilihan();
    expect(daftarTerpilih()).toEqual([]);
  });
});

describe("harusCariLangsung", () => {
  it("menunggu ≥ 2 karakter, mengirim saat dikosongkan, dan tidak mengulang kiriman yang sama", () => {
    expect(harusCariLangsung("s", "")).toBe(false);
    expect(harusCariLangsung("sa", "")).toBe(true);
    expect(harusCariLangsung(" sari ", "sari")).toBe(false);
    expect(harusCariLangsung("", "sari")).toBe(true);
    expect(harusCariLangsung("", "")).toBe(false);
  });
});
