"use client";

import { useEffect } from "react";
import { EVENT_LONCENG_SEGARKAN } from "@/presentation/components/layout/notification-bell-helpers";

/**
 * Menandai tiket dibaca sekali saat dibuka, lalu meminta lonceng mengambil
 * ulang (refetch pindah halaman bisa mendahului POST ini). Fail-silent.
 */
export function TandaiDibaca({ tiketId }: { tiketId: string }) {
  useEffect(() => {
    fetch(`/api/v1/layanan/tiket/${tiketId}/dibaca`, { method: "POST" })
      .then((res) => {
        if (res.ok) window.dispatchEvent(new Event(EVENT_LONCENG_SEGARKAN));
      })
      .catch(() => {});
  }, [tiketId]);
  return null;
}
