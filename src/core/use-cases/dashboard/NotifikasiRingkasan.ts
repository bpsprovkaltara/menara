/**
 * Modul: Use case: NotifikasiRingkasan
 * Tanggung jawab: Notifikasi in-app DERIVED — tanpa tabel/status baca baru.
 * Murni agregasi read-only lintas domain (periode KP, usulan, agenda
 * kepegawaian), sama pola dengan AgendaKepegawaian.
 */

import { AppRole } from "@/generated/prisma/enums";
import type { IDashboardQuery } from "@/core/repositories/IDashboardQuery";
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

/** Halaman kerja tiap hal menurut role — dipakai lonceng dan panel dashboard. */
export function hrefNotifikasi(role: AppRole) {
  return role === AppRole.KEPALA ? HREF_KEPALA : HREF_ADMIN;
}

export class NotifikasiRingkasan {
  constructor(
    private readonly query: IDashboardQuery,
    private readonly agenda: AgendaKepegawaian
  ) {}

  async execute(opts: {
    role: AppRole;
    unitKerjaIds: string[] | null;
  }): Promise<Result<NotifikasiRingkasanData, DomainError>> {
    const href = hrefNotifikasi(opts.role);
    // undefined → AgendaKepegawaian tanpa batas (ADMIN/SUPERADMIN)
    const unitKerjaIds = opts.unitKerjaIds ?? undefined;

    const [periodeAktifCount, agendaResult] = await Promise.all([
      this.query.countPeriodeKpAktif(),
      this.agenda.execute({ unitKerjaIds }),
    ]);

    if (!agendaResult.ok) return agendaResult;
    const { kenaikanPangkat, pensiun, usulanMenunggu: usulanMenungguCount } = agendaResult.value;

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
