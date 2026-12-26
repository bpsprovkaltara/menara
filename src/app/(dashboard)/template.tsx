import { PageTransition } from "@/presentation/components/layout/page-transition";

/**
 * Transisi halaman dashboard (standar motion T6): konten masuk dengan fade +
 * naik 8px, tanpa animasi keluar. Sidebar, topbar, dan breadcrumb berada di
 * layout sehingga tidak ikut beranimasi.
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
