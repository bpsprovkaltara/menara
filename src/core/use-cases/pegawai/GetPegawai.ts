import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";

export class GetPegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(id: string): Promise<Pegawai> {
    const pegawai = await this.repo.findById(id);
    if (!pegawai) {
      throw new Error(`Pegawai dengan id "${id}" tidak ditemukan`);
    }
    return pegawai;
  }

  async executeByNip(nip: string): Promise<Pegawai> {
    const pegawai = await this.repo.findByNip(nip);
    if (!pegawai) {
      throw new Error(`Pegawai dengan NIP "${nip}" tidak ditemukan`);
    }
    return pegawai;
  }
}
