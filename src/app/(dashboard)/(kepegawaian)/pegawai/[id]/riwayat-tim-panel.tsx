import {
  requirePageRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/enums";
import { resolveListRiwayatTimPegawaiUseCase } from "@/application/composition/tim-kerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import type { RiwayatTimPegawaiRow } from "@/core/repositories/IKeanggotaanTimRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import { SectionCard } from "@/presentation/components/ui/section-card";
import { History } from "lucide-react";

function fmt(d: Date) {
  return d.toISOString().slice(0, 10);
}

function barisKeanggotaan(r: RiwayatTimPegawaiRow) {
  return `${r.jabatanPenugasanNama} · ${r.timNama} · ${r.satkerNama}`;
}

export async function RiwayatTimPanel({ pegawaiId }: { pegawaiId: string }) {
  const session = await requirePageRole([
    AppRole.SUPER_ADMIN,
    AppRole.ADMIN,
    AppRole.KEPALA,
  ]);
  const unitKerjaIds = await resolveUnitScopeForSession(session);

  // Pegawai di luar scope KEPALA → NotFoundError dari use case → tampil tanpa
  // riwayat (halaman pegawai detail yang mengatur akses utama; panel ini
  // read-only). Error lain (mis. DB) tetap dilempar — jangan ditelan.
  let rows: RiwayatTimPegawaiRow[] = [];
  try {
    const result = unwrap(
      await resolveListRiwayatTimPegawaiUseCase().execute({
        pegawaiId,
        unitKerjaIds,
      }),
    );
    rows = result.rows;
  } catch (e) {
    if (!(e instanceof NotFoundError)) throw e;
  }

  const aktif = rows.filter((r) => r.keanggotaan.aktif);
  const tertutup = rows.filter((r) => !r.keanggotaan.aktif);

  return (
    <SectionCard title="Riwayat Tim" icon={<History className="h-4 w-4" />}>
      <div className="space-y-4 text-sm">
        {rows.length === 0 ? (
          <p className="text-content-tertiary">Belum ada riwayat tim tercatat.</p>
        ) : (
          <>
            <div>
              <p className="text-xs font-medium text-content-tertiary">
                Keanggotaan aktif
              </p>
              {aktif.length > 0 ? (
                <ul className="ml-4 list-disc">
                  {aktif.map((r) => (
                    <li key={r.keanggotaan.id}>
                      {barisKeanggotaan(r)} · sejak {fmt(r.keanggotaan.tglMulai)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-content-tertiary">
                  Tidak ada keanggotaan aktif.
                </p>
              )}
            </div>

            {tertutup.length > 0 && (
              <div>
                <p className="text-xs font-medium text-content-tertiary">
                  Riwayat tertutup
                </p>
                <ul className="ml-4 list-disc text-content-tertiary">
                  {tertutup.map((r) => (
                    <li key={r.keanggotaan.id}>
                      {barisKeanggotaan(r)} · {fmt(r.keanggotaan.tglMulai)}–
                      {r.keanggotaan.tglSelesai
                        ? fmt(r.keanggotaan.tglSelesai)
                        : "—"}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </SectionCard>
  );
}
