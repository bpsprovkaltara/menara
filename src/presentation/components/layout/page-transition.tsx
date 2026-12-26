"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useRoutePending } from "./route-pending";

/** Sama dengan utilitas DS `animate-page-in`: fade + naik 8px, 200 ms, ease-out DS. */
const PAGE_IN: Keyframe[] = [
  { opacity: 0, transform: "translateY(8px)" },
  { opacity: 1, transform: "none" },
];
const PAGE_IN_TIMING: KeyframeAnimationOptions = {
  duration: 200,
  easing: "cubic-bezier(0.16, 1, 0.3, 1)",
};

/**
 * Pembungkus konten halaman dashboard (T6). Saat mount, kelas DS
 * `animate-page-in` memainkan entrance. `template.tsx` hanya remount saat
 * segmen pertama berubah (mis. `/pegawai` → `/dashboard`), padahal banyak menu
 * berada di segmen yang sama (`/perencanaan/*`, grup `(kepegawaian)`), jadi
 * perubahan pathname berikutnya memutar ulang animasi yang sama lewat Web
 * Animations tanpa me-remount halaman (state komponen tetap). Perubahan query
 * (filter, paging) tidak dianimasikan; tabel diredupkan selama navigasinya
 * tertunda. Tanpa animasi keluar; sidebar dan topbar tidak ikut bergerak.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const pathnameTerakhir = useRef(pathname);
  const pending = useRoutePending();

  // Layout effect: berjalan sebelum paint, jadi konten baru tidak sempat tampil penuh dulu.
  useLayoutEffect(() => {
    if (pathnameTerakhir.current === pathname) return;
    pathnameTerakhir.current = pathname;
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(PAGE_IN, PAGE_IN_TIMING);
  }, [pathname]);

  return (
    <div ref={ref} className="menara-page animate-page-in" data-route-pending={pending || undefined}>
      {children}
    </div>
  );
}
