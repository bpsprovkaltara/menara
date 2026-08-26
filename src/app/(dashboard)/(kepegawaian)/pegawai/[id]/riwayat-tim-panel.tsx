import {
  requirePageRole,
  resolveUnitScopeForSession,
} from "@/shared/lib/authz";
import { AppRole } from "@/generated/prisma/client";
import { resolveListRiwayatTimPegawaiUseCase } from "@/application/composition/tim-kerja";
import { unwrap } from "@/interface-adapters/http/unwrap";
import type { RiwayatTimPegawaiRow } from "@/core/repositories/IKeanggotaanTimRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import { SectionCard } from "@/components/ui/section-card";
import { History } from "lucide-react";

const PERAN_LABEL: Record<string, string> = {
  KETUA: "Ketua",
  WAKIL: "Wakil",
  ANGGOTA: "Anggota",
};
const JENIS_LABEL: Record<string, string> = {
  PRIMARY: "Utama",
  SECONDARY: "Tambahan",
};

function fmt(d: Date) {
  return d.toISOString().slice(0, 10);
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

  const aktifUtama = rows.find(
    (r) => r.keanggotaan.aktif && r.keanggotaan.utama,
  );
  const aktifTambahan = rows.filter(
    (r) => r.keanggotaan.aktif && !r.keanggotaan.utama,
  );
  const tertutup = rows.filter((r) => !r.keanggotaan.aktif);

  return (
    <SectionCard title="Riwayat Tim" icon={<History className="h-4 w-4" />}>
      <div className="space-y-4 text-sm">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Tim utama saat ini</p>
          {aktifUtama ? (
            <p>
              {aktifUtama.timNama} · {PERAN_LABEL[aktifUtama.keanggotaan.peran]} · sejak {fmt(aktifUtama.keanggotaan.tglMulai)}
            </p>
          ) : (
            <p className="text-muted-foreground">Tidak ada tim utama aktif.</p>
          )}
        </div>

        {aktifTambahan.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Penugasan tambahan aktif</p>
            <ul className="ml-4 list-disc">
              {aktifTambahan.map((r) => (
                <li key={r.keanggotaan.id}>
                  {r.timNama} · {PERAN_LABEL[r.keanggotaan.peran]} · sejak {fmt(r.keanggotaan.tglMulai)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {tertutup.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground">Riwayat tertutup</p>
            <ul className="ml-4 list-disc text-muted-foreground">
              {tertutup.map((r) => (
                <li key={r.keanggotaan.id}>
                  {r.timNama} · {PERAN_LABEL[r.keanggotaan.peran]} · {JENIS_LABEL[r.keanggotaan.jenis]} · {fmt(r.keanggotaan.tglMulai)}–{r.keanggotaan.tglSelesai ? fmt(r.keanggotaan.tglSelesai) : "—"}
                </li>
              ))}
            </ul>
          </div>
        )}

        {rows.length === 0 && (
          <p className="text-muted-foreground">Belum ada riwayat tim tercatat.</p>
        )}
      </div>
    </SectionCard>
  );
}
