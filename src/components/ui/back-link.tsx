import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Back-link kecil (panah + label) yang dipakai di atas DetailHero maupun
 * langsung di halaman list turunan. Diekstrak dari detail-hero.tsx agar satu
 * sumber styling untuk seluruh navigasi "kembali".
 *
 * Label: nama induk singkat (mis. "Pegawai", "Kenaikan Pangkat"),
 * bukan frasa "Kembali ke …".
 */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-content-tertiary transition-colors hover:bg-surface-sunken hover:text-content-primary"
    >
      <ArrowLeft className="h-4 w-4" />
      {label}
    </Link>
  );
}
