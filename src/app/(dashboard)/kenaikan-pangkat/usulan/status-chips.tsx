import { LinkButton } from "@/components/ui/link-button";

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "Semua Status" },
  { value: "DRAFT", label: "Draft" },
  { value: "SIAP_VERIFIKASI", label: "Siap Verifikasi" },
  { value: "SIAP_USUL", label: "Siap Usul" },
  { value: "DIUSULKAN", label: "Diusulkan" },
  { value: "DITOLAK", label: "Ditolak" },
];

/**
 * Chip filter status untuk halaman Daftar Usulan Kenaikan Pangkat.
 * Diekstrak dari page.tsx agar markup utama lebih bersih.
 */
export function StatusChips({ statusAktif }: { statusAktif: string | undefined }) {
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {STATUS_FILTER_OPTIONS.map((opt) => (
        <LinkButton
          key={opt.value}
          variant={statusAktif === (opt.value || undefined) ? "default" : "outline"}
          href={opt.value ? `/kenaikan-pangkat/usulan?status=${opt.value}` : "/kenaikan-pangkat/usulan"}
          size="sm"
        >
          {opt.label}
        </LinkButton>
      ))}
    </div>
  );
}
