"use client";

import type { ReactNode } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";

/**
 * Kartu filter daftar tiket (Tiket Saya dan Antrean): kelompok Terbuka/Ditutup
 * di popover Filter, hidup di URL (`?kelompok=ditutup`; terbuka = tanpa param).
 */
export function KelompokTiketFilterBar({
  basePath,
  summary,
  actions,
}: {
  basePath: "/layanan" | "/layanan/antrean";
  summary?: ReactNode;
  actions?: ReactNode;
}) {
  const { navigate, reset, sp } = useFilterNavigation(basePath);
  const ditutup = sp.get("kelompok") === "ditutup";

  return (
    <ListToolbar
      summary={summary}
      actions={actions}
      activeFilters={
        ditutup
          ? [{ key: "kelompok", label: "Kelompok: Ditutup", onRemove: () => navigate({ kelompok: "" }) }]
          : []
      }
      onReset={ditutup ? reset : undefined}
      filters={
        <div className="space-y-1.5">
          <Label htmlFor="kelompok-tiket">Kelompok tiket</Label>
          <SelectInput
            id="kelompok-tiket"
            value={ditutup ? "ditutup" : ""}
            onChange={(e) => navigate({ kelompok: e.target.value })}
          >
            <option value="">Terbuka</option>
            <option value="ditutup">Ditutup</option>
          </SelectInput>
        </div>
      }
    />
  );
}
