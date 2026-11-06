import { EmptyState } from "@/presentation/components/patterns/empty-state";
import { SectionCard } from "@/presentation/components/patterns/section-card";

/**
 * Empty state eksplisit saat KEPALA belum memiliki scope satker. Kondisi ini
 * berlaku ketika kepala belum ditetapkan pada unit kerja atau ketika Ketua
 * Bagian/Subbagian Umum belum memiliki anggota tim organik yang tercatat.
 */
export function KepalaScopeEmptyState() {
  return (
    <SectionCard>
      <EmptyState
        illustration="empty"
        title="Belum ada data dalam lingkup Anda"
        description="Anda mungkin belum ditetapkan sebagai kepala satuan kerja, atau keanggotaan tim organik Bagian/Subbagian Umum yang Anda pimpin belum tercatat. Hubungi Super Admin untuk memeriksa penetapan kepala atau data keanggotaan tim."
        compact
      />
    </SectionCard>
  );
}
