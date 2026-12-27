/** Bentuk 3D halaman depan: jumlah atribut dihitung manual, jadi harus cocok dengan titiknya. */
import { describe, expect, it } from "bun:test";
import type { BufferGeometry } from "three";
import { boatGeometry, houseGeometry, officeGeometry } from "../src/presentation/components/landing/river-models";

const angka = (g: BufferGeometry, nama: string) => Array.from(g.getAttribute(nama).array);

describe("bentuk halaman depan", () => {
  it.each([
    ["rumah", houseGeometry],
    ["kantor beratap limas", () => officeGeometry(true)],
    ["kantor beratap datar", () => officeGeometry(false)],
  ])("%s berdiri di tanah, atapnya di atas badan", (_nama, buat) => {
    const g = buat();
    const titik = g.getAttribute("position").count;
    const atap = angka(g, "roof");
    expect(atap).toHaveLength(titik);
    expect(g.getAttribute("normal").count).toBe(titik);
    expect([...angka(g, "position"), ...angka(g, "normal")].every(Number.isFinite)).toBe(true);

    const tinggi = (bagian: number) => atap.flatMap((a, i) => (a === bagian ? [g.getAttribute("position").getY(i)] : []));
    expect(Math.min(...tinggi(0))).toBeCloseTo(0);
    expect(Math.max(...tinggi(1))).toBeGreaterThan(Math.max(...tinggi(0)));
  });

  it("lambung perahu sepanjang yang diminta, haluan lebih tinggi daripada tengahnya", () => {
    const g = boatGeometry(9);
    const p = g.getAttribute("position");
    expect(p.count % 3).toBe(0);
    expect(angka(g, "position").every(Number.isFinite)).toBe(true);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeCloseTo(9);
    const tepi = (dekat: (x: number) => boolean) => Math.max(...Array.from({ length: p.count }, (_, i) => (dekat(p.getX(i)) ? p.getY(i) : -Infinity)));
    expect(tepi((x) => x > 4.4)).toBeGreaterThan(tepi((x) => Math.abs(x) < 0.1));
  });
});
