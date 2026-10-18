import { describe, expect, it } from "vitest";
import {
  ALASAN_GERBANG_LABEL,
  TEKS_CUTI,
  fmtWaktuWita,
  kodePendek,
  labelMenunggu,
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

  it("kodePendek mengambil delapan karakter pertama", () => {
    expect(kodePendek("3f2a9c1e-1111-4111-8111-111111111111")).toBe("#3f2a9c1e");
  });

  it("fmtWaktuWita memakai zona Asia/Makassar", () => {
    // 16:30 UTC = 00:30 WITA keesokan harinya.
    expect(fmtWaktuWita(new Date("2026-07-21T16:30:00Z"))).toMatch(/22/);
  });

  it("setiap alasan gerbang punya penjelasan awam", () => {
    expect(Object.keys(ALASAN_GERBANG_LABEL).sort()).toEqual([
      "JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA",
      "KEPALA_SUBBAGIAN_KOSONG",
      "SATKER_TIDAK_TERDATA",
      "TIM_SDM_KOSONG",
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
  });

  it("teks cuti merujuk SIPECUT", () => {
    expect(TEKS_CUTI).toMatch(/SIPECUT/);
  });
});
