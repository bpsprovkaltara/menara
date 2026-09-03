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
    (patch: Record<string, string>) => {
      const params = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v) params.set(k, v);
        else params.delete(k);
      }
      params.delete("page");
      router.push(`${basePath}?${params.toString()}`);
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
