import type { NotifikasiItem } from "@/core/use-cases/dashboard/NotifikasiRingkasan";

export interface RingkasanLonceng {
  items: NotifikasiItem[];
  total: number;
}

const KOSONG: RingkasanLonceng = { items: [], total: 0 };

/** Gabungan dua sumber lonceng; sumber gagal (`null`) dianggap kosong. */
export function gabungNotifikasi(
  a: RingkasanLonceng | null,
  b: RingkasanLonceng | null,
): RingkasanLonceng {
  const x = a ?? KOSONG;
  const y = b ?? KOSONG;
  return { items: [...x.items, ...y.items], total: x.total + y.total };
}

/** Dikirim setelah tiket ditandai dibaca, agar lonceng mengambil ulang angka. */
export const EVENT_LONCENG_SEGARKAN = "menara:lonceng-segarkan";
