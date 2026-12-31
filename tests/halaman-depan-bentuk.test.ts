/** Bentuk 3D halaman depan: jumlah atribut dihitung manual, jadi harus cocok dengan titiknya. */
import { describe, expect, it } from "bun:test";
import type { BufferGeometry } from "three";
import { ketintingGeometry, speedboatGeometry } from "../src/presentation/components/landing/river-boats";
import { houseGeometry, officeGeometry } from "../src/presentation/components/landing/river-models";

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

  // Ukuran dalam meter; mesin, poros, dan tiang bendera berada di luar lambung.
  it.each([
    ["speedboat", speedboatGeometry, 10, 2.22],
    ["ketinting", () => ketintingGeometry("#2f8a5b"), 6.5, 0.75],
  ])("%s seukuran aslinya, haluan lebih tinggi daripada tengah lambung", (_nama, buat, panjang, lebar) => {
    const g = buat();
    const p = g.getAttribute("position");
    expect(p.count % 3).toBe(0);
    expect(angka(g, "paint")).toHaveLength(p.count * 4);
    expect([...angka(g, "position"), ...angka(g, "normal")].every(Number.isFinite)).toBe(true);

    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(max.x).toBeCloseTo(panjang / 2);
    expect(max.z - min.z).toBeCloseTo(lebar, 1);

    const titik = Array.from({ length: p.count }, (_, i) => ({
      x: p.getX(i),
      y: p.getY(i),
      z: p.getZ(i),
    }));
    const bibir = (dekat: (x: number) => boolean) => Math.max(...titik.flatMap(({ x, y, z }) => (dekat(x) && Math.abs(z) > lebar * 0.49 ? [y] : [])));
    const haluan = Math.max(...titik.flatMap(({ x, y }) => (x > panjang * 0.495 ? [y] : [])));
    expect(haluan).toBeGreaterThan(bibir((x) => Math.abs(x) < 0.5));
  });
});
