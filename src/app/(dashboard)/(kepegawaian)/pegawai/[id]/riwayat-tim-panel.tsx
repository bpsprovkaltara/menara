import { SectionCard } from "@/presentation/components/patterns/section-card";
import { History } from "lucide-react";

// Sumber data tim yang baru diisi tiket #84; sampai itu panel hanya empty state.
export function RiwayatTimPanel() {
  return (
    <SectionCard title="Riwayat Tim" icon={<History className="h-4 w-4" />}>
      <p className="text-sm text-content-tertiary">
        Belum ada data tim. Keanggotaan tim akan tampil di sini setelah sumber
        data tim baru tersambung.
      </p>
    </SectionCard>
  );
}
