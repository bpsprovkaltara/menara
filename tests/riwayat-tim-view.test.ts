/** Tampilan panel riwayat tim: kolom wajib, status/asal sebagai teks, tiga keadaan. */
import { describe, expect, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RiwayatTimView } from "../src/presentation/components/app/riwayat-tim-view";

const baris = {
  id: "k1", timNama: "Tim Sintetis", satker: "BPS Fiktif", periode: "Periode 2026", periodeMulai: null, periodeSelesai: null, isKetua: true,
  tanggalMulai: new Date("2026-01-15T00:00:00Z"), tanggalSelesai: null, status: "SESUAI", sumber: "KIPAPP", catatan: null,
};
const html = (p: Parameters<typeof RiwayatTimView>[0]) => renderToStaticMarkup(createElement(RiwayatTimView, p));

describe("RiwayatTimView", () => {
  it("menampilkan kolom wajib, peran, status lapangan dan asal sebagai teks, dan waktu sinkron", () => {
    const out = html({ keadaan: "ok", baris: [baris], sinkronTerakhir: new Date("2026-11-01T02:00:00Z") });
    for (const t of ["Tim Sintetis", "BPS Fiktif", "Periode 2026", "Ketua", "15 Jan 2026", "SESUAI", "KIPAPP", "Sinkron terakhir:"]) {
      expect(out).toContain(t);
    }
    expect(out).not.toContain("Catatan");
  });

  it("rentang periode tampil bila tanggalnya ada; tanpa tanggal hanya nama periode", () => {
    const rentang = { periodeMulai: new Date("2026-01-01"), periodeSelesai: new Date("2026-06-30") };
    const out = html({ keadaan: "ok", baris: [{ ...baris, ...rentang }], sinkronTerakhir: null });
    expect(out).toContain("Periode 2026");
    expect(out).toContain("01 Jan 2026 – 30 Jun 2026");
    expect(html({ keadaan: "ok", baris: [baris], sinkronTerakhir: null })).not.toContain("–");
  });

  it("kolom catatan hanya muncul bila ada catatan; peran anggota", () => {
    const out = html({ keadaan: "ok", baris: [{ ...baris, isKetua: false, catatan: "Beda dengan KIPAPP" }], sinkronTerakhir: null });
    expect(out).toContain("Anggota");
    expect(out).toContain("Beda dengan KIPAPP");
    expect(out).toContain("belum pernah");
  });

  it("kosong, memuat, dan galat punya tampilan sendiri tanpa pesan teknis", () => {
    expect(html({ keadaan: "ok", baris: [], sinkronTerakhir: null })).toContain("Belum ada riwayat tim");
    expect(html({ keadaan: "memuat" })).toContain("Memuat riwayat tim");
    const galat = html({ keadaan: "galat" });
    expect(galat).toContain('role="alert"');
    expect(galat).toContain("tidak dapat dimuat");
  });
});
