import { PageSkeleton } from "@/presentation/components/patterns/page-skeleton";

/**
 * Skeleton bersama /pegawai + /unit-kerja. Ditaruh di level route group
 * (bukan per-folder) karena /unit-kerja mengambil seluruh pohon unit tanpa
 * pagination — begitu jadi tab bersebelahan, klik tanpa skeleton terasa
 * menggantung.
 */
export default function KepegawaianLoading() {
  return <PageSkeleton variant="table" />;
}
