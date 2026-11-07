import {
  type SectionTab,
} from "@/presentation/components/patterns/section-tabs";

const PER_SATKER: SectionTab = {
  href: "/perencanaan/penempatan",
  label: "Per Satker",
};
const LINTAS_SATKER: SectionTab = {
  href: "/perencanaan/antrean",
  label: "Lintas Satker",
};

/**
 * Tab lokal yang menghubungkan papan Penempatan (per satker, tulis,
 * `SUPER_ADMIN`/`ADMIN`) dan antrean Belum Ditempatkan (lintas satker,
 * baca-saja, juga kebuka untuk `KEPALA`). Keduanya tetap menyalakan tab
 * global "Penempatan" yang sama (lihat `matchPrefixes` di
 * `section-tab-config.ts`).
 *
 * KEPALA yang membuka `/perencanaan/penempatan` langsung di-redirect ke
 * `/perencanaan/antrean` (lihat `penempatan/page.tsx`), jadi mereka cuma
 * diberi tab "Lintas Satker" — tidak ada tautan ke halaman yang akan
 * langsung menolak mereka.
 */
export function penempatanLocalTabs(bisaMelihatPapan: boolean): SectionTab[] {
  return bisaMelihatPapan ? [PER_SATKER, LINTAS_SATKER] : [LINTAS_SATKER];
}
