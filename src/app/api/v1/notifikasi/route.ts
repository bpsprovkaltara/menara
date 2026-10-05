/**
 * Modul: API: /api/v1/notifikasi
 * Tanggung jawab: Ringkasan notifikasi in-app DERIVED untuk lonceng topbar.
 *
 * CATATAN PERUBAHAN (modul Tiket): menambahkan 1 item notifikasi "tiket
 * menunggu" untuk ADMIN/SUPER_ADMIN, dihitung lewat use case ListTiket yang
 * sama dipakai halaman /tiket — jadi aturan privasi SAPA_SDM otomatis ikut
 * berlaku di sini juga (ADMIN yang tidak berwenang tidak akan melihat
 * hitungan tiket SAPA_SDM di lonceng ini).
 */

import { requireDashboardRead, resolveUnitScopeForSession } from "@/shared/lib/authz";
import { resolveNotifikasiRingkasanUseCase } from "@/application/composition/dashboard";
import { resolveListTiketUseCase } from "@/application/composition/tiket";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

/** GET — Ringkasan notifikasi, berscope ke unit KEPALA (SUPER_ADMIN/ADMIN tanpa batas). */
export async function GET() {
  return withErrorMapping(async () => {
    const session = await requireDashboardRead();
    const unitKerjaIds = await resolveUnitScopeForSession(session);

    const data = unwrap(
      await resolveNotifikasiRingkasanUseCase().execute({
        role: session.user.role,
        unitKerjaIds,
      })
    );

    // Tambahan: notifikasi tiket menunggu, hanya untuk ADMIN/SUPER_ADMIN
    // (PEGAWAI/KEPALA tidak pernah sampai ke sini — lonceng disembunyikan
    // untuk mereka di NotificationBell).
    if (session.user.role === "ADMIN" || session.user.role === "SUPER_ADMIN") {
      const resultTiket = unwrap(
        await resolveListTiketUseCase().execute({
          actor: { userId: session.user.id, role: session.user.role },
          status: "MENUNGGU",
          limit: 1, // hanya butuh `total`, bukan daftarnya
        })
      );

      if (resultTiket.total > 0) {
        data.items.push({
          key: "tiket-menunggu",
          label: `${resultTiket.total} tiket menunggu jawaban`,
          count: resultTiket.total,
          href: "/tiket",
        });
        data.total += resultTiket.total;
      }
    }

    return ok(data);
  });
}
