/** Transisi halaman dashboard dan navigasi filter yang tertunda (standar motion T6/T7). */
import { describe, expect, it, vi } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const didorong: string[] = [];
vi.mock("next/navigation", () => ({
  usePathname: () => "/pegawai",
  useRouter: () => ({ push: (url: string) => didorong.push(url) }),
  useSearchParams: () => new URLSearchParams("search=ani&page=3"),
}));

import DashboardTemplate from "../src/app/(dashboard)/template";
import { PageTransition } from "../src/presentation/components/layout/page-transition";
import {
  RoutePendingProvider,
  useRoutePending,
  useRouteTransition,
} from "../src/presentation/components/layout/route-pending";
import { useFilterNavigation } from "../src/presentation/hooks/use-filter-navigation";

describe("PageTransition", () => {
  it("membungkus konten dengan kelas entrance DS tanpa penanda pending", () => {
    const html = renderToStaticMarkup(createElement(PageTransition, null, "isi"));
    expect(html).toBe('<div class="menara-page animate-page-in">isi</div>');
  });

  it("dipakai template dashboard", () => {
    const html = renderToStaticMarkup(createElement(DashboardTemplate, null, "halaman"));
    expect(html).toContain('class="menara-page animate-page-in"');
    expect(html).toContain("halaman");
  });

  it("tidak pending saat render awal di dalam provider", () => {
    const html = renderToStaticMarkup(
      createElement(RoutePendingProvider, null, createElement(PageTransition, null, "isi")),
    );
    expect(html).not.toContain("data-route-pending");
  });
});

describe("route pending", () => {
  it("di luar provider: tidak pending dan callback dijalankan langsung", () => {
    const hasil: { pending: boolean | null; jalan: boolean } = { pending: null, jalan: false };
    function Probe() {
      hasil.pending = useRoutePending();
      useRouteTransition()(() => {
        hasil.jalan = true;
      });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));
    expect(hasil).toEqual({ pending: false, jalan: true });
  });

  it("useFilterNavigation mendorong URL baru tanpa param page", () => {
    didorong.length = 0;
    function Probe() {
      const { navigate, reset } = useFilterNavigation("/pegawai");
      navigate({ unitKerjaId: "u1", search: "" });
      reset();
      return null;
    }
    renderToStaticMarkup(createElement(Probe));
    expect(didorong).toEqual(["/pegawai?unitKerjaId=u1", "/pegawai"]);
  });
});
