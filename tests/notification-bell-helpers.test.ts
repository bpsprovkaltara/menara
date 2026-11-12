import { describe, expect, it } from "bun:test";
import { gabungNotifikasi } from "../src/presentation/components/layout/notification-bell-helpers";

const item = (key: string, count: number) => ({ key, label: key, count, href: `/${key}` });

describe("gabungNotifikasi", () => {
  it("menjumlahkan total dan menjaga urutan a lalu b", () => {
    const hasil = gabungNotifikasi(
      { items: [item("kp", 2)], total: 2 },
      { items: [item("layanan-tanggapan", 1), item("layanan-antrean", 3)], total: 4 },
    );
    expect(hasil.total).toBe(6);
    expect(hasil.items.map((i) => i.key)).toEqual(["kp", "layanan-tanggapan", "layanan-antrean"]);
  });

  it("sumber gagal (null) dianggap kosong", () => {
    expect(gabungNotifikasi(null, { items: [item("x", 1)], total: 1 })).toEqual({
      items: [item("x", 1)],
      total: 1,
    });
    expect(gabungNotifikasi(null, null)).toEqual({ items: [], total: 0 });
  });
});
