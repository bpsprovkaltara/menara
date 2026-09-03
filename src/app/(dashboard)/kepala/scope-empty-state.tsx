import { EmptyState } from "@bpsprovkaltara/design-system";
import { SectionCard } from "@/presentation/components/ui/section-card";

/**
 * Empty state eksplisit untuk KEPALA yang belum ditetapkan sebagai kepala
 * unit kerja mana pun (`UnitKerja.kepalaId` belum di-set). Wajib dipakai di
 * setiap halaman `/kepala/*` saat `resolveUnitScopeForSession` -> `[]`,
 * supaya tidak terlihat seperti tabel kosong senyap.
 */
export function KepalaScopeEmptyState() {
  return (
    <SectionCard>
      <EmptyState
        illustration="empty"
        title="Anda belum ditetapkan sebagai kepala unit kerja mana pun"
        description="Hubungi Super Admin untuk menetapkan Anda sebagai kepala satuan kerja di halaman Unit Kerja."
        compact
      />
    </SectionCard>
  );
}
