import { describe, expect, it } from "bun:test";
import {
  ALASAN_GERBANG_LABEL,
  TEKS_CUTI,
  fmtWaktuWita,
  kodePendek,
  labelJenisTiket,
  labelMenunggu,
  pathTabLayanan,
  statusTiketLabel,
  statusTiketVariant,
  tabLayanan,
} from "../src/shared/constants/layanan";
import type { VariantKey } from "../src/app/(dashboard)/kenaikan-pangkat/usulan/status-variants";

describe("presenter layanan", () => {
  it("label dan variant status", () => {
    expect(statusTiketLabel("TERBUKA")).toBe("Terbuka");
    expect(statusTiketLabel("SELESAI")).toBe("Selesai");
    const v: VariantKey[] = [statusTiketVariant("TERBUKA"), statusTiketVariant("SELESAI")];
    expect(v).toEqual(["pending", "approved"]);
  });

  it("label dan variant status permintaan R2", () => {
    const status = ["DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"] as const;
    expect(status.map(statusTiketLabel)).toEqual(["Dikabulkan", "Ditolak", "Diteruskan", "Dibatalkan"]);
    const v: VariantKey[] = status.map(statusTiketVariant);
    expect(v).toEqual(["approved", "destructive", "secondary", "outline"]);
  });

  it("labelJenisTiket: laci, jenis, dan kategori", () => {
    expect(labelJenisTiket({ laci: "KONSULTASI", jenisPermintaan: null })).toBe("Konsultasi");
    expect(labelJenisTiket({ laci: "PERMINTAAN", jenisPermintaan: "PERUBAHAN_DATA" })).toBe(
      "Permintaan · Perubahan data",
    );
    expect(
      labelJenisTiket({
        laci: "PERMINTAAN",
        jenisPermintaan: "PERUBAHAN_DATA",
        kategoriPerubahanData: "PRESENSI",
      }),
    ).toBe("Permintaan · Perubahan data (presensi)");
    expect(labelJenisTiket({ laci: "PERMINTAAN", jenisPermintaan: "SALINAN_SK" })).toBe(
      "Permintaan · Salinan SK",
    );
    expect(labelJenisTiket({ laci: "PERMINTAAN", jenisPermintaan: "PERMINTAAN_SK" })).toBe(
      "Permintaan · Penerbitan SK",
    );
  });

  it("labelMenunggu menurut status, stempel, dan peran", () => {
    const menunggu = { status: "TERBUKA" as const, menungguPetugasSejak: new Date() };
    const dijawab = { status: "TERBUKA" as const, menungguPetugasSejak: null };
    expect(labelMenunggu(menunggu, "PEMILIK")).toBe("Menunggu petugas");
    expect(labelMenunggu(menunggu, "PENJAWAB")).toBe("Menunggu Anda");
    expect(labelMenunggu(menunggu, "PEMBACA")).toBe("Menunggu petugas");
    expect(labelMenunggu(dijawab, "PEMILIK")).toBe("Menunggu Anda");
    expect(labelMenunggu(dijawab, "PENJAWAB")).toBe("Menunggu pemilik");
    expect(labelMenunggu({ status: "SELESAI", menungguPetugasSejak: null }, "PEMILIK")).toBe("Ditutup");
  });

  it("DIPROSES: badge info dan label menunggu tetap terbuka", () => {
    expect(statusTiketLabel("DIPROSES")).toBe("Diproses");
    const v: VariantKey = statusTiketVariant("DIPROSES");
    expect(v).toBe("revised");
    expect(labelMenunggu({ status: "DIPROSES", menungguPetugasSejak: null }, "PEMILIK")).toBeNull();
    expect(labelMenunggu({ status: "DIPROSES", menungguPetugasSejak: new Date() }, "PENJAWAB")).toBe("Menunggu Anda");
  });

  it("kodePendek mengambil delapan karakter pertama", () => {
    expect(kodePendek("3f2a9c1e-1111-4111-8111-111111111111")).toBe("#3f2a9c1e");
  });

  it("fmtWaktuWita memakai zona Asia/Makassar", () => {
    // 16:30 UTC = 00:30 WITA keesokan harinya.
    expect(fmtWaktuWita(new Date("2026-07-21T16:30:00Z"))).toMatch(/22/);
  });

  it("setiap alasan gerbang punya penjelasan awam", () => {
    expect(Object.keys(ALASAN_GERBANG_LABEL).sort()).toEqual([
      "PETUGAS_KOSONG",
      "SATKER_TIDAK_TERDATA",
    ]);
    for (const teks of Object.values(ALASAN_GERBANG_LABEL)) {
      expect(teks).not.toMatch(/_/);
    }
  });

  it("tab Antrean hanya untuk yang boleh antrean", () => {
    expect(tabLayanan({ bolehAntrean: false })).toEqual([{ href: "/layanan", label: "Tiket Saya" }]);
    expect(tabLayanan({ bolehAntrean: true }).map((t) => t.href)).toEqual([
      "/layanan",
      "/layanan/antrean",
    ]);
    expect(
      tabLayanan({ bolehAntrean: true, bolehKelolaPetugas: true }).map((t) => t.href),
    ).toEqual(["/layanan", "/layanan/antrean", "/layanan/petugas"]);
  });

  it("teks cuti merujuk SIPECUT", () => {
    expect(TEKS_CUTI).toMatch(/SIPECUT/);
  });
});

describe("pathTabLayanan", () => {
  const detail = "/layanan/d6a5174b-1da1-4b5a-a711-555d6a0f4c35";
  it("detail dari antrean menyalakan tab Antrean", () => {
    expect(pathTabLayanan(detail, "antrean")).toBe("/layanan/antrean");
  });
  it("tanpa asal atau asal lain tetap di pathname", () => {
    expect(pathTabLayanan(detail, null)).toBe(detail);
    expect(pathTabLayanan(detail, "lain")).toBe(detail);
  });
  it("halaman non-detail tidak ditimpa", () => {
    expect(pathTabLayanan("/layanan/baru", "antrean")).toBe("/layanan/baru");
    expect(pathTabLayanan("/layanan/petugas", "antrean")).toBe("/layanan/petugas");
    expect(pathTabLayanan("/layanan/antrean", "antrean")).toBe("/layanan/antrean");
    expect(pathTabLayanan("/layanan", "antrean")).toBe("/layanan");
  });
});
