import { describe, expect, it } from "bun:test";
import {
  susunSalinan,
  type OpsiSalin,
  type PegawaiTerpilih,
} from "@/presentation/lib/salin-pegawai";

/** Data sintetis, bukan pegawai nyata. */
const sari: PegawaiTerpilih = {
  id: "pg-1",
  nama: "Sari Dewi",
  nip: "198001012005011001",
  username: "sari.dw",
  jabatan: "Statistisi Ahli Pertama",
  satker: "BPS Provinsi Kaltara",
  golongan: "III/b",
};
const budi: PegawaiTerpilih = {
  id: "pg-2",
  nama: "Budi <Santoso> & Co",
  nip: "198502102010012002",
  username: null,
  jabatan: "Pengolah\tData",
  satker: "BPS Kota Tarakan",
  golongan: "II/a",
};

const opsi = (o: Partial<OpsiSalin> = {}): OpsiSalin => ({
  kolom: ["nama", "nip", "username"],
  bentuk: "tabel",
  nomor: true,
  judul: true,
  ...o,
});

describe("susunSalinan", () => {
  it("tanpa baris atau tanpa kolom → null", () => {
    expect(susunSalinan([], opsi())).toBeNull();
    expect(susunSalinan([sari], opsi({ kolom: [] }))).toBeNull();
  });

  it("tabel: TSV dengan No. + judul, kolom mengikuti urutan kanonis, username kosong '-'", () => {
    const hasil = susunSalinan([sari, budi], opsi({ kolom: ["username", "nama", "nip"] }));
    expect(hasil?.text).toBe(
      [
        "No.\tNama\tNIP\tUsername",
        "1\tSari Dewi\t198001012005011001\tsari.dw",
        "2\tBudi <Santoso> & Co\t198502102010012002\t-",
      ].join("\n"),
    );
  });

  it("tabel HTML: thead/tbody, isi di-escape", () => {
    const html = susunSalinan([budi], opsi())?.html ?? "";
    expect(html).toStartWith("<table");
    expect(html).toContain("<thead>");
    expect(html).toContain(">Budi &lt;Santoso&gt; &amp; Co</td>");
    expect(html).not.toContain("<Santoso>");
  });

  it("tabel tanpa nomor dan judul", () => {
    const hasil = susunSalinan([sari], opsi({ kolom: ["nama", "satker"], nomor: false, judul: false }));
    expect(hasil?.text).toBe("Sari Dewi\tBPS Provinsi Kaltara");
    expect(hasil?.html).not.toContain("<thead>");
  });

  it("tab di dalam nilai diganti spasi agar kolom TSV tidak bergeser", () => {
    const hasil = susunSalinan([budi], opsi({ kolom: ["jabatan"], nomor: false, judul: false }));
    expect(hasil?.text).toBe("Pengolah Data");
  });

  it("nilai berawalan = + @ diberi apostrof di teks, tidak di HTML", () => {
    const rumus = { ...sari, username: "=HYPERLINK(1)" };
    const hasil = susunSalinan([rumus], opsi({ kolom: ["username"], nomor: false, judul: false }));
    expect(hasil?.text).toBe("'=HYPERLINK(1)");
    expect(hasil?.html).toContain(">=HYPERLINK(1)</td>");
  });

  it("daftar bernomor: NIP berlabel, HTML <ol>", () => {
    const hasil = susunSalinan([sari, budi], opsi({ bentuk: "daftar", kolom: ["nama", "nip", "jabatan"] }));
    expect(hasil?.text).toBe(
      [
        "1. Sari Dewi, NIP 198001012005011001, Statistisi Ahli Pertama",
        "2. Budi <Santoso> & Co, NIP 198502102010012002, Pengolah Data",
      ].join("\n"),
    );
    expect(hasil?.html).toStartWith("<ol><li>Sari Dewi, NIP");
  });

  it("daftar tanpa nomor: satu paragraf per pegawai", () => {
    const hasil = susunSalinan([sari], opsi({ bentuk: "daftar", nomor: false, kolom: ["nama", "satker"] }));
    expect(hasil?.text).toBe("Sari Dewi, BPS Provinsi Kaltara");
    expect(hasil?.html).toBe('<p style="margin:0">Sari Dewi, BPS Provinsi Kaltara</p>');
  });
});
