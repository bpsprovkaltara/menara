"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";

/**
 * Hook untuk navigasi filter URL.
 * Mengekstrak pola set/delete param + delete("page") yang berulang
 * di 4 filter-bar (pegawai, mutasi/pegawai, kenaikan-pangkat/pegawai, perencanaan/peta-jabatan).
 *
 * @param basePath  — path tanpa trailing slash, mis. "/kenaikan-pangkat/pegawai"
 */
export function useFilterNavigation(basePath: string) {
  const router = useRouter();
  const sp = useSearchParams();

  const navigate = useCallback(
    /**
     * @param opts.replace  ganti entri riwayat alih-alih menambah — dipakai
     *   pencarian langsung supaya tiap ketikan tidak menumpuk di tombol Back.
     */
    (patch: Record<string, string>, opts?: { replace?: boolean }) => {
      const params = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      params.delete("page");
      const href = `${basePath}?${params.toString()}`;
      if (opts?.replace) router.replace(href);
      else router.push(href);
    },
    [basePath, router, sp],
  );

  const reset = useCallback(() => {
    router.push(basePath);
  }, [basePath, router]);

  const hasFilter = useCallback(
    (...keys: string[]) => keys.some((k) => !!sp.get(k)),
    [sp],
  );

  return { navigate, reset, hasFilter, sp };
}
