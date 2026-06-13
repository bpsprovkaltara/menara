import { randomUUID } from "crypto";
import { IDokumenKepegawaianRepository, CreateDokumenKepegawaianDTO } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";
import { JenisDokumen } from "@/generated/prisma/client";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface CreateDokumenKepegawaianInput {
  pegawaiId: string;
  uploadedById?: string | null;
  jenis: JenisDokumen;
  nama: string;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  keterangan?: string | null;
}

export class CreateDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(input: CreateDokumenKepegawaianInput): Promise<Result<DokumenKepegawaian, DomainError>> {
    const dto: CreateDokumenKepegawaianDTO = {
      id: randomUUID(),
      pegawaiId: input.pegawaiId,
      uploadedById: input.uploadedById ?? null,
      jenis: input.jenis,
      nama: input.nama,
      fileUrl: input.fileUrl,
      fileSize: input.fileSize ?? null,
      mimeType: input.mimeType ?? null,
      keterangan: input.keterangan ?? null,
    };

    return ok(await this.repo.create(dto));
  }
}
