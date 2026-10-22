import type { DomainError } from "@/core/errors/domain-error";
import type { NotifikasiItem } from "@/core/use-cases/dashboard/NotifikasiRingkasan";
import { ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatKapasitas } from "./KapasitasLayanan";

/** Label hanya berisi angka: tanpa judul, nama, jalur, atau nomor (spec §12). */
export class RingkasanPemberitahuanLayanan {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
  }): Promise<Result<{ items: NotifikasiItem[]; total: number }, DomainError>> {
    const { kriteria } = await muatKapasitas(this.deps, input.userId);
    if (!kriteria) return ok({ items: [], total: 0 });

    const { tanggapanUntukPemilik, menungguPenjawab } =
      await this.deps.tiket.hitungPemberitahuan(kriteria);
    const items: NotifikasiItem[] = [
      {
        key: "layanan-tanggapan",
        label: `${tanggapanUntukPemilik} tiket Anda mendapat tanggapan`,
        count: tanggapanUntukPemilik,
        href: "/layanan",
      },
      {
        key: "layanan-antrean",
        label: `${menungguPenjawab} tiket menunggu tanggapan Anda`,
        count: menungguPenjawab,
        href: "/layanan/antrean",
      },
    ].filter((item) => item.count > 0);
    return ok({
      items,
      total: items.reduce((jumlah, item) => jumlah + item.count, 0),
    });
  }
}
