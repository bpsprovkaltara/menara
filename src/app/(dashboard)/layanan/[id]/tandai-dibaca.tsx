"use client";

import { useEffect } from "react";

/** Menandai tiket dibaca sekali saat dibuka. Fail-silent: angka lonceng saja yang tertunda. */
export function TandaiDibaca({ tiketId }: { tiketId: string }) {
  useEffect(() => {
    fetch(`/api/v1/layanan/tiket/${tiketId}/dibaca`, { method: "POST" }).catch(() => {});
  }, [tiketId]);
  return null;
}
