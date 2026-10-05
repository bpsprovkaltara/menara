import { randomUUID } from "crypto";
import { ITiketRepository } from "@/core/repositories/ITiketRepository";
import { Tiket } from "@/core/entities/Tiket";
import { KategoriTiket, JenisPengajuanKepegawaian } from "@/generated/prisma/enums";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface CreateTiketInput {
  pembuatId: string;
  kategori: KategoriTiket;
  jenisPengajuan?: JenisPengajuanKepegawaian | null;
  judul: string;
  deskripsi: string;
}

// Prefiks kode tiket per kategori, biar gampang dikenali sekilas dari
// daftarnya — mis. "SAPA-2026-003" langsung kelihatan beda dari "TJ-2026-014".
const PREFIX: Record<KategoriTiket, string> = {
  TANYA_JAWAB: "TJ",
  PENGAJUAN_NOMOR_SURAT: "SRT",
  SAPA_SDM: "SAPA",
};

export class CreateTiket {
  constructor(private readonly repo: ITiketRepository) {}

  async execute(input: CreateTiketInput): Promise<Result<Tiket, DomainError>> {
    const tahun = new Date().getFullYear();
    const jumlahTahunIni = await this.repo.countByYear(tahun);
    const nomorUrut = String(jumlahTahunIni + 1).padStart(3, "0");
    const kode = `${PREFIX[input.kategori]}-${tahun}-${nomorUrut}`;

    const tiket = await this.repo.create({
      id: randomUUID(),
      kode,
      pembuatId: input.pembuatId,
      kategori: input.kategori,
      jenisPengajuan: input.jenisPengajuan ?? null,
      judul: input.judul,
      deskripsi: input.deskripsi,
    });

    return ok(tiket);
  }
}
