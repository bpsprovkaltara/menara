import { AlertTriangle, Crown } from "lucide-react";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { AppLinkButton } from "@/presentation/lib/ds-link";
import {
  LABEL_ALASAN_KEPALA,
  type AlasanKepalaTidakLayak,
} from "@/core/services/kelayakan-kepala";

/**
 * Ringkasan kepala satker di header blok satker pada Peta Jabatan — hanya
 * baca. Penetapan kepala (dan jabatan kepala) pindah ke halaman detail Unit
 * Kerja lewat `KepalaUnitPanel`; dua jalur menulis ke aksi yang sama adalah
 * sumber drift, bukan kenyamanan, jadi panel ini hanya menunjuk ke sana.
 */
export function KepalaSatkerPanel({
  satkerId,
  satkerNama,
  namaKepala,
  namaJabatanKepala,
  alasanDriftKepala,
}: {
  satkerId: string;
  satkerNama: string;
  /** Nama kepala tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  /** Nama jabatan kepala satker ini (katalog); `null` bila belum ditentukan. */
  namaJabatanKepala: string | null;
  /** Alasan kepala tercatat tidak lagi layak; kosong berarti layak/tanpa kepala. */
  alasanDriftKepala: AlasanKepalaTidakLayak[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Crown className="h-4 w-4" aria-hidden />
        Kepala satker:
        {namaKepala ? (
          <span className="font-medium text-content-primary">{namaKepala}</span>
        ) : (
          <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
        )}
      </span>

      <span className="text-xs text-muted-foreground">
        Jabatan kepala:{" "}
        {namaJabatanKepala ?? (
          <StatusBadge variant="outline">Belum ditentukan</StatusBadge>
        )}
      </span>

      {alasanDriftKepala.length > 0 && (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-warning"
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          Kepala tercatat tidak lagi memenuhi syarat:{" "}
          {alasanDriftKepala.map((alasan) => LABEL_ALASAN_KEPALA[alasan]).join("; ")}
        </span>
      )}

      <AppLinkButton
        href={`/unit-kerja/${satkerId}`}
        variant="outline"
        size="sm"
        aria-label={`Kelola kepala satker ${satkerNama} di halaman Unit Kerja`}
      >
        Kelola di Unit Kerja
      </AppLinkButton>
    </div>
  );
}
