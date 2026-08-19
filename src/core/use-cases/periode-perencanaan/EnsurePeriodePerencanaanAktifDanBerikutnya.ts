import { randomUUID } from "crypto";
import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface EnsurePeriodePerencanaanResult {
  active: PeriodePerencanaan;
  next: PeriodePerencanaan;
}

function batasSemester(tahun: number, semester: number): { mulai: Date; selesai: Date } {
  return semester === 1
    ? { mulai: new Date(Date.UTC(tahun, 0, 1)), selesai: new Date(Date.UTC(tahun, 5, 30)) }
    : { mulai: new Date(Date.UTC(tahun, 6, 1)), selesai: new Date(Date.UTC(tahun, 11, 31)) };
}

function tupleBerikutnya(tahun: number, semester: number): { tahun: number; semester: number } {
  return semester === 1 ? { tahun, semester: 2 } : { tahun: tahun + 1, semester: 1 };
}

/**
 * Satu-satunya titik masuk auto-generate periode — tidak ada cron di repo
 * ini, jadi invariant "periode aktif + 1 periode berikutnya selalu ada"
 * ditegakkan lazy, dipanggil di request path (halaman/route), bukan job
 * terjadwal. Idempoten: dipanggil berulang tidak membuat duplikat karena
 * `@@unique([tahun, semester])` + cek-sebelum-create.
 */
export class EnsurePeriodePerencanaanAktifDanBerikutnya {
  constructor(
    private readonly repo: IPeriodePerencanaanRepository,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(): Promise<Result<EnsurePeriodePerencanaanResult, DomainError>> {
    let active = await this.repo.findActive();
    if (!active) {
      const now = this.clock();
      const tahun = now.getUTCFullYear();
      const semester = now.getUTCMonth() < 6 ? 1 : 2;
      active = await this.getOrCreate(tahun, semester);
    }

    const nextTuple = tupleBerikutnya(active.tahun, active.semester);
    const next = await this.getOrCreate(nextTuple.tahun, nextTuple.semester);

    return ok({ active, next });
  }

  private async getOrCreate(tahun: number, semester: number): Promise<PeriodePerencanaan> {
    const existing = await this.repo.findByTahunSemester(tahun, semester);
    if (existing) return existing;

    const { mulai, selesai } = batasSemester(tahun, semester);
    return this.repo.create({
      id: randomUUID(),
      tahun,
      semester,
      tanggalMulai: mulai,
      tanggalSelesai: selesai,
    });
  }
}
