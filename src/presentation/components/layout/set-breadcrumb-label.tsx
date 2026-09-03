"use client";

import { useBreadcrumbLabel } from "@/presentation/components/layout/breadcrumb-context";

/**
 * Komponen client tipis untuk mengeset label breadcrumb leaf secara dinamis
 * dari halaman server (mis. nama pegawai di halaman detail).
 * Render null — tidak ada UI, hanya efek samping context.
 */
export function SetBreadcrumbLabel({ label }: { label: string }) {
  useBreadcrumbLabel(label);
  return null;
}
