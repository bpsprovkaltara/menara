/**
 * Modul: Infrastructure: form-pesan.ts
 * Tanggung jawab: Membaca `multipart/form-data` pesan tiket (spec lampiran §5):
 * bidang teks apa adanya, bidang `lampiran` berulang dibaca ke bytes, divalidasi
 * `validasiLampiran`, dan di-hash. Nama dan isi berkas tidak pernah masuk pesan
 * galat maupun log (spec lampiran §9).
 */

import { createHash } from "node:crypto";
import { ValidationError } from "@/core/errors/domain-error";
import { periksaDocx } from "./docx";
import type { LampiranBaru } from "@/core/repositories/ITiketStore";
import {
  BATAS_LAMPIRAN,
  BIDANG_LAMPIRAN,
  periksaUkuranDanJumlah,
  validasiLampiran,
  type GalatLampiran,
} from "@/shared/utils/lampiran";

function galat(g: GalatLampiran): ValidationError {
  return new ValidationError(g.pesan, { alasan: g.alasan });
}

export async function bacaFormPesan(
  req: Request,
): Promise<{ bidang: Record<string, string>; lampiran: LampiranBaru[] }> {
  // Tolak lebih awal sebelum badan dibaca ke memori.
  if (Number(req.headers.get("content-length") ?? 0) > BATAS_LAMPIRAN.badanMaks) {
    throw galat({ alasan: "LAMPIRAN_TERLALU_BESAR", pesan: "Total kiriman melebihi 16 MB." });
  }
  const form = await req.formData().catch(() => null);
  if (!form) throw new ValidationError("Kiriman harus berupa multipart/form-data.");

  const bidang: Record<string, string> = {};
  const berkas: File[] = [];
  for (const [kunci, nilai] of form.entries()) {
    if (kunci === BIDANG_LAMPIRAN) {
      if (typeof nilai === "string") throw new ValidationError("Bidang lampiran harus berisi berkas.");
      berkas.push(nilai);
    } else if (typeof nilai === "string") {
      bidang[kunci] = nilai;
    } else {
      throw new ValidationError("Berkas hanya boleh dikirim pada bidang lampiran.");
    }
  }

  const awal = periksaUkuranDanJumlah(berkas.map((f) => ({ ukuran: f.size })));
  if (awal) throw galat(awal);

  const hasil = validasiLampiran(
    await Promise.all(
      berkas.map(async (f) => ({ nama: f.name, isi: new Uint8Array(await f.arrayBuffer()) })),
    ),
    periksaDocx,
  );
  if (!hasil.ok) throw galat(hasil.error);

  return {
    bidang,
    lampiran: hasil.value.map((l) => ({
      ...l,
      sha256: createHash("sha256").update(l.isi).digest("hex"),
    })),
  };
}

/** Bidang boolean dari form: hanya `"true"`/`"false"`; nilai lain dibiarkan agar Zod menolak. */
export function bidangBoolean(nilai: string | undefined): boolean | string | undefined {
  return nilai === "true" ? true : nilai === "false" ? false : nilai;
}
