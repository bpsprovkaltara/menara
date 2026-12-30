/**
 * Modul: Composition: layanan.ts
 * Tanggung jawab: Wiring use case layanan kepegawaian (gerbang dan tiket
 * konsultasi) ke adapter Prisma. Route dan halaman tidak membuat repository sendiri.
 */

import type { DepsTiket } from "@/core/use-cases/layanan/deps";
import { AmbilLampiran } from "@/core/use-cases/layanan/AmbilLampiran";
import { BalasTiket } from "@/core/use-cases/layanan/BalasTiket";
import { BuatTiket } from "@/core/use-cases/layanan/BuatTiket";
import { BukaPermintaanDariKonsultasi } from "@/core/use-cases/layanan/BukaPermintaanDariKonsultasi";
import { DaftarPegawaiPenerima } from "@/core/use-cases/layanan/DaftarPegawaiPenerima";
import { PratinjauMitraSuratTugas } from "@/core/use-cases/layanan/PratinjauMitraSuratTugas";
import { parseMitraWorkbook } from "@/infrastructure/layanan/parse-mitra-workbook";
import { UbahSuratTugas } from "@/core/use-cases/layanan/UbahSuratTugas";
import { SuntingSuratTugasPetugas } from "@/core/use-cases/layanan/SuntingSuratTugasPetugas";
import { SiapkanSuratTugas } from "@/core/use-cases/layanan/SiapkanSuratTugas";
import { UnggahNaskahFinal } from "@/core/use-cases/layanan/UnggahNaskahFinal";
import { BukaKunciSuratTugas } from "@/core/use-cases/layanan/BukaKunciSuratTugas";
import { UnduhNaskahSuratTugas } from "@/core/use-cases/layanan/UnduhNaskahSuratTugas";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import { KapasitasLayanan } from "@/core/use-cases/layanan/KapasitasLayanan";
import { ListAntreanTiket } from "@/core/use-cases/layanan/ListAntreanTiket";
import { ListTiketSaya } from "@/core/use-cases/layanan/ListTiketSaya";
import { NilaiGerbangLayanan } from "@/core/use-cases/layanan/NilaiGerbangLayanan";
import { RingkasanPemberitahuanLayanan } from "@/core/use-cases/layanan/RingkasanPemberitahuanLayanan";
import { TandaiTiketDibaca } from "@/core/use-cases/layanan/TandaiTiketDibaca";
import { UbahStatusTiket } from "@/core/use-cases/layanan/UbahStatusTiket";
import { prisma } from "@/infrastructure/database/prisma/client";
import { DocxtemplaterSuratTugasRenderer } from "@/infrastructure/naskah/DocxtemplaterSuratTugasRenderer";
import { PrismaGerbangLayananQuery } from "@/infrastructure/database/repositories/PrismaGerbangLayananQuery";
import { PrismaPembacaTiketQuery } from "@/infrastructure/database/repositories/PrismaPembacaTiketQuery";
import { bacaKonfigurasiNewReminder } from "@/infrastructure/new-reminder/config";
import { PrismaTiketStore } from "@/infrastructure/database/repositories/PrismaTiketStore";

export function resolveNilaiGerbangLayananUseCase(): NilaiGerbangLayanan {
  return new NilaiGerbangLayanan(new PrismaGerbangLayananQuery(prisma));
}

function depsTiket(): DepsTiket {
  return {
    tiket: new PrismaTiketStore(prisma, { catatPesanWa: bacaKonfigurasiNewReminder() !== null }),
    pembaca: new PrismaPembacaTiketQuery(prisma),
    gerbang: new PrismaGerbangLayananQuery(prisma),
  };
}

export function resolveKapasitasLayananUseCase(): KapasitasLayanan {
  return new KapasitasLayanan(depsTiket());
}

export function resolveBuatTiketUseCase(): BuatTiket {
  return new BuatTiket(depsTiket());
}

export function resolveUbahSuratTugasUseCase(): UbahSuratTugas {
  return new UbahSuratTugas(depsTiket());
}

export function resolveSuntingSuratTugasPetugasUseCase(): SuntingSuratTugasPetugas {
  return new SuntingSuratTugasPetugas(depsTiket());
}

export function resolveSiapkanSuratTugasUseCase(): SiapkanSuratTugas {
  return new SiapkanSuratTugas(depsTiket());
}

export function resolveUnggahNaskahFinalUseCase(): UnggahNaskahFinal {
  return new UnggahNaskahFinal(depsTiket());
}

export function resolveBukaKunciSuratTugasUseCase(): BukaKunciSuratTugas {
  return new BukaKunciSuratTugas(depsTiket());
}

export function resolveUnduhNaskahSuratTugasUseCase(): UnduhNaskahSuratTugas {
  return new UnduhNaskahSuratTugas(depsTiket(), new DocxtemplaterSuratTugasRenderer());
}

export function resolvePratinjauMitraSuratTugasUseCase(): PratinjauMitraSuratTugas {
  return new PratinjauMitraSuratTugas(depsTiket(), parseMitraWorkbook);
}
export function resolveDaftarPegawaiPenerimaUseCase(): DaftarPegawaiPenerima {
  return new DaftarPegawaiPenerima(depsTiket());
}

export function resolveBalasTiketUseCase(): BalasTiket {
  return new BalasTiket(depsTiket());
}

export function resolveUbahStatusTiketUseCase(): UbahStatusTiket {
  return new UbahStatusTiket(depsTiket());
}

export function resolveBukaPermintaanDariKonsultasiUseCase(): BukaPermintaanDariKonsultasi {
  return new BukaPermintaanDariKonsultasi(depsTiket());
}

export function resolveGetTiketUseCase(): GetTiket {
  return new GetTiket(depsTiket());
}

export function resolveListTiketSayaUseCase(): ListTiketSaya {
  return new ListTiketSaya(depsTiket());
}

export function resolveListAntreanTiketUseCase(): ListAntreanTiket {
  return new ListAntreanTiket(depsTiket());
}

export function resolveTandaiTiketDibacaUseCase(): TandaiTiketDibaca {
  return new TandaiTiketDibaca(depsTiket());
}

export function resolveRingkasanPemberitahuanLayananUseCase(): RingkasanPemberitahuanLayanan {
  return new RingkasanPemberitahuanLayanan(depsTiket());
}

export function resolveAmbilLampiranUseCase(): AmbilLampiran {
  return new AmbilLampiran(depsTiket());
}
