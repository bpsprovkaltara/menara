/**
 * Modul: Use case: NotifikasiRingkasan
 * Tanggung jawab: Notifikasi in-app DERIVED — tanpa tabel/status baca baru.
 * Murni agregasi read-only lintas domain (periode KP, usulan, agenda
 * kepegawaian), sama pola dengan AgendaKepegawaian.
 */

import { AppRole, StatusUsulan, type PrismaClient } from "@/generated/prisma/client";
import { AgendaKepegawaian } from "@/core/use-cases/dashboard/AgendaKepegawaian";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface NotifikasiItem {
  key: string;
  label: string;
  count: number;
  href: string;
}

export interface NotifikasiRingkasanData {
  items: NotifikasiItem[];
  total: number;
}

// Href berbeda per role — KEPALA diarahkan ke halaman kerjanya sendiri,
// ADMIN/SUPERADMIN ke modul kenaikan pangkat penuh.
const HREF_ADMIN = {
  periodeAktif: "/kenaikan-pangkat/periode",
  usulanMenunggu: "/kenaikan-pangkat/usulan",
  kpLayak: "/kenaikan-pangkat",
  pensiunDekat: "/kenaikan-pangkat",
} as const;

const HREF_KEPALA = {
  periodeAktif: "/kepala/persetujuan",
  usulanMenunggu: "/kepala/persetujuan",
  kpLayak: "/kepala/pegawai",
  pensiunDekat: "/kepala/pegawai",
} as const;

export class NotifikasiRingkasan {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly agenda: AgendaKepegawaian
  ) {}

  async execute(opts: {
    role: AppRole;
    unitKerjaIds: string[] | null;
  }): Promise<Result<NotifikasiRingkasanData, DomainError>> {
    const isKepala = opts.role === AppRole.KEPALA;
    const href = isKepala ? HREF_KEPALA : HREF_ADMIN;
    // undefined → AgendaKepegawaian/usulan query tanpa batas (ADMIN/SUPERADMIN)
    const unitKerjaIds = opts.unitKerjaIds ?? undefined;

    const [periodeAktifCount, usulanMenungguCount, agendaResult] = await Promise.all([
      this.prisma.periodeKenaikanPangkat.count({ where: { aktif: true } }),
      this.prisma.usulanKenaikanPangkat.count({
        where: {
          statusUsulan: StatusUsulan.SIAP_VERIFIKASI,
          // Konsisten dengan PrismaUsulanKenaikanPangkatRepository.findAll —
          // scoping KEPALA lewat relasi pegawai.unitKerjaId, sama definisi
          // "usulan menunggu" yang dipakai halaman /kepala/persetujuan.
          ...(unitKerjaIds && { pegawai: { unitKerjaId: { in: unitKerjaIds } } }),
        },
      }),
      this.agenda.execute({ unitKerjaIds }),
    ]);

    if (!agendaResult.ok) return agendaResult;
    const { kenaikanPangkat, pensiun } = agendaResult.value;

    const items: NotifikasiItem[] = [
      {
        key: "periode-kp-aktif",
        label: `${periodeAktifCount} periode kenaikan pangkat aktif`,
        count: periodeAktifCount,
        href: href.periodeAktif,
      },
      {
        key: "usulan-menunggu",
        label: `${usulanMenungguCount} usulan menunggu verifikasi`,
        count: usulanMenungguCount,
        href: href.usulanMenunggu,
      },
      {
        key: "kp-layak",
        label: `${kenaikanPangkat.count} pegawai layak naik pangkat ≤3 bulan`,
        count: kenaikanPangkat.count,
        href: href.kpLayak,
      },
      {
        key: "pensiun-dekat",
        label: `${pensiun.count} pegawai mendekati BUP`,
        count: pensiun.count,
        href: href.pensiunDekat,
      },
    ].filter((item) => item.count > 0);

    return ok({
      items,
      total: items.reduce((sum, item) => sum + item.count, 0),
    });
  }
}
