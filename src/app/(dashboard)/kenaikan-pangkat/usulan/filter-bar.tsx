"use client";

import type { ReactNode } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import {
  ListToolbar,
  type ListToolbarActiveFilter,
} from "@/presentation/components/patterns/list-toolbar";

export interface UsulanStatusOption {
  value: string;
  /** Teks pilihan, sudah berisi jumlah bila ada (mis. "Draft (2)"). */
  label: string;
  /** Teks badge/aktif tanpa jumlah. */
  badge: string;
}

/** Kartu filter daftar usulan di atas kartu tabel; filter status hidup di URL. */
export function UsulanFilterBar({
  statusOptions,
  summary,
}: {
  statusOptions: UsulanStatusOption[];
  summary?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/kenaikan-pangkat/usulan");

  const status = sp.get("status") ?? "";
  const activeFilters: ListToolbarActiveFilter[] = status
    ? [
        {
          key: "status",
          label: `Status: ${statusOptions.find((o) => o.value === status)?.badge ?? status}`,
          onRemove: () => navigate({ status: "" }),
        },
      ]
    : [];

  return (
    <ListToolbar
      summary={summary}
      activeFilters={activeFilters}
      onReset={hasFilter("status") ? reset : undefined}
      filters={
        <div className="space-y-1.5">
          <Label htmlFor="usulan-status">Status usulan</Label>
          <SelectInput
            id="usulan-status"
            value={status}
            onChange={(e) => navigate({ status: e.target.value })}
          >
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SelectInput>
        </div>
      }
    />
  );
}
