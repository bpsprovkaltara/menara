import type { IPesanWaStore } from "@/core/repositories/IPesanWaStore";
import { BATAS_KABAR_MS } from "@/core/services/pesan-wa";

/** Pengiriman yang gagal, kedaluwarsa, atau tidak pernah dikabari hasilnya. Guard peran ada di halaman. */
export class DaftarPesanWaGagal {
  constructor(
    private readonly store: IPesanWaStore,
    private readonly dikonfigurasi: boolean,
  ) {}

  async execute({ page, pageSize }: { page: number; pageSize: number }) {
    const daftar = await this.store.daftarGagal({
      skip: (page - 1) * pageSize,
      take: pageSize,
      tanpaKabarSejak: new Date(Date.now() - BATAS_KABAR_MS),
    });
    return { dikonfigurasi: this.dikonfigurasi, ...daftar };
  }
}
