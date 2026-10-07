import { AppRole } from "@/generated/prisma/client";

/**
 * Gate validator for UsulanKenaikanPangkat workflow transitions.
 * Pure function — no I/O. Returns the first blocking reason, or null if all gates pass.
 *
 * Rule 18 (blueprint §18): before reaching SIAP_USUL / DIUSULKAN, all of:
 *  1. statusAk = true (AK terpenuhi)
 *  2. hasPenetapanPak = true (ada PAK)
 *  3. golonganAwalId dan golonganTujuanId terset
 *  4. statusDokumen = LENGKAP
 *  5. statusUjiKompetensi ≠ PERLU
 *  6. periodeId terset
 */
export function validateGateSiapUsul(
  usulan: {
    statusAk: boolean;
    golonganAwalId: string | null;
    golonganTujuanId: string | null;
    statusDokumen: string;
    statusUjiKompetensi: string;
    periodeId: string | null;
  },
  hasPenetapanPak: boolean
): string | null {
  if (!usulan.statusAk) return "Angka Kredit belum memenuhi syarat kenaikan pangkat.";
  if (!hasPenetapanPak) return "Belum ada Penetapan PAK (PAK awal) untuk pegawai ini.";
  if (!usulan.golonganAwalId) return "Golongan awal belum ditetapkan.";
  if (!usulan.golonganTujuanId) return "Golongan tujuan belum ditetapkan.";
  if (usulan.statusDokumen !== "LENGKAP") return "Dokumen administrasi belum lengkap.";
  if (usulan.statusUjiKompetensi === "PERLU")
    return "Uji kompetensi diperlukan sebelum usulan dapat diproses.";
  if (!usulan.periodeId) return "Periode kenaikan pangkat belum dipilih.";
  return null;
}

const ALLOWED_USULAN_TRANSITIONS = {
  DRAFT: ["DRAFT", "SIAP_VERIFIKASI", "DITOLAK"],
  SIAP_VERIFIKASI: ["SIAP_VERIFIKASI", "DRAFT", "SIAP_USUL", "DITOLAK"],
  SIAP_USUL: ["SIAP_USUL", "SIAP_VERIFIKASI", "DIUSULKAN", "DITOLAK"],
  DIUSULKAN: ["DIUSULKAN"],
  DITOLAK: ["DITOLAK", "DRAFT"],
} as const;

export type UsulanWorkflowStatus = keyof typeof ALLOWED_USULAN_TRANSITIONS;

export function validateUsulanStatusTransition(
  from: UsulanWorkflowStatus,
  to: UsulanWorkflowStatus
): string | null {
  if (ALLOWED_USULAN_TRANSITIONS[from].includes(to as never)) {
    return null;
  }

  return `Transisi status usulan dari ${from} ke ${to} tidak diizinkan.`;
}

/**
 * Aktor mana yang boleh melakukan transisi status tertentu (Rule: gate approval
 * KEPALA). SUPER_ADMIN selalu lolos. Transisi yang tidak terdaftar eksplisit
 * di matriks (mis. self-transition, mundur ke DRAFT/DITOLAK) dianggap tindakan
 * administratif — ADMIN/SUPER_ADMIN saja.
 */
const ACTOR_TRANSITION_MATRIX: Partial<
  Record<`${UsulanWorkflowStatus}>${UsulanWorkflowStatus}`, AppRole[]>
> = {
  "DRAFT>SIAP_VERIFIKASI": [AppRole.ADMIN],
  "SIAP_VERIFIKASI>SIAP_USUL": [AppRole.KEPALA],
  "SIAP_VERIFIKASI>DITOLAK": [AppRole.KEPALA],
  "SIAP_USUL>DITOLAK": [AppRole.KEPALA],
  "SIAP_USUL>DIUSULKAN": [AppRole.ADMIN],
};

export function validateUsulanTransitionActor(
  from: UsulanWorkflowStatus,
  to: UsulanWorkflowStatus,
  actorRole: AppRole
): string | null {
  if (actorRole === AppRole.SUPER_ADMIN) return null;

  const allowed = ACTOR_TRANSITION_MATRIX[`${from}>${to}`] ?? [AppRole.ADMIN];
  if (allowed.includes(actorRole)) return null;

  return `Peran ${actorRole} tidak berwenang mengubah status usulan dari ${from} ke ${to}.`;
}

/**
 * Daftar status tujuan yang boleh DITAWARKAN ke `actorRole` dari status
 * `from` — self-loop dikeluarkan dan matriks aktor tetap diberlakukan
 * (SUPER_ADMIN lolos semua). Satu-satunya sumber kebenaran untuk opsi UI
 * "Ubah Status"; jangan menyalin tabel transisi ini ke client.
 */
export function allowedTransisiUsulan(
  from: UsulanWorkflowStatus,
  actorRole: AppRole
): UsulanWorkflowStatus[] {
  return ALLOWED_USULAN_TRANSITIONS[from].filter(
    (to) =>
      to !== from &&
      validateUsulanTransitionActor(from, to, actorRole) === null
  );
}
