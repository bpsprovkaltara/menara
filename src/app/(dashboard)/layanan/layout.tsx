import type { ReactNode } from "react";
import { requirePageRole } from "@/shared/lib/authz";
import { AppRole, canWrite } from "@/shared/lib/roles";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveKapasitasLayananUseCase } from "@/application/composition/layanan";
import { buildNavItemsForRole } from "@/presentation/components/layout/nav-config";
import { LayananNav } from "./layanan-nav";
import { tabLayanan } from "@/shared/constants/layanan";

/**
 * Tab Antrean dan Petugas Layanan hanya presentasi; authz asli tetap di tiap page dan use case.
 * Layout tidak di-render ulang saat navigasi, jadi kapasitas dibaca sekali
 * per masuk segmen.
 */
export default async function LayananLayout({ children }: { children: ReactNode }) {
  const session = await requirePageRole(Object.values(AppRole));
  const role = session.user.role;
  const kapasitas = unwrap(
    await resolveKapasitasLayananUseCase().execute({ userId: session.user.id }),
  );

  return (
    <>
      <LayananNav
        tabs={tabLayanan({ ...kapasitas, bolehKelolaPetugas: canWrite(role) })}
        navItems={buildNavItemsForRole(role)}
        role={role}
      />
      {children}
    </>
  );
}
