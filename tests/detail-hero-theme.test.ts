import { describe, expect, it } from "bun:test";
import {
  renderHeroPattern,
  resolveHeroTheme,
} from "@/presentation/components/app/detail-hero-theme";

describe("resolveHeroTheme", () => {
  it("returns a serializable theme for the Server-to-Client boundary", () => {
    const resolved = resolveHeroTheme("Statistisi Ahli Madya", "FUNGSIONAL");

    expect(resolved).toEqual({
      theme: {
        key: "statistisi",
        bg: "bg-gradient-to-br from-[#132a4a] via-[#1d3a5f] to-[#334155]",
        fg: "light",
      },
      tier: 4,
    });
    expect(() => structuredClone(resolved)).not.toThrow();
  });

  it.each([
    ["Kepala Bagian Umum", "ADMINISTRATOR"],
    [null, null],
  ])("keeps every resolver branch serializable", (jabatan, jenisJabatan) => {
    expect(() =>
      structuredClone(resolveHeroTheme(jabatan, jenisJabatan))
    ).not.toThrow();
  });

  it("renders patterns inside the client-owned registry", () => {
    expect(renderHeroPattern("statistisi", 4)).toBeTruthy();
    expect(renderHeroPattern("default", 2)).toBeUndefined();
  });
});
