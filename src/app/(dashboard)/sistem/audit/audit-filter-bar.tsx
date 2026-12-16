"use client";

import type { ReactNode } from "react";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { Label } from "@/presentation/components/ui/label";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { ListToolbar, type ListToolbarActiveFilter } from "@/presentation/components/patterns/list-toolbar";

type Opsi = { value: string; label: string };

/** Kartu filter Log Audit di atas kartu tabel; entitas/aksi hidup di URL. */
export function AuditFilterBar({
  entitasOptions,
  aksiOptions,
  summary,
}: {
  entitasOptions: Opsi[];
  aksiOptions: Opsi[];
  summary?: ReactNode;
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/sistem/audit");

  const entity = sp.get("entity") ?? "";
  const action = sp.get("action") ?? "";
  const labelDari = (opsi: Opsi[], v: string) => opsi.find((o) => o.value === v)?.label ?? v;

  const activeFilters: ListToolbarActiveFilter[] = [];
  if (entity) activeFilters.push({ key: "entity", label: `Entitas: ${labelDari(entitasOptions, entity)}`, onRemove: () => navigate({ entity: "" }) });
  if (action) activeFilters.push({ key: "action", label: `Aksi: ${labelDari(aksiOptions, action)}`, onRemove: () => navigate({ action: "" }) });

  return (
    <ListToolbar
      summary={summary}
      activeFilters={activeFilters}
      onReset={hasFilter("entity", "action") ? reset : undefined}
      filters={
        <>
          <div className="space-y-1.5">
            <Label htmlFor="audit-entitas">Entitas</Label>
            <SelectInput id="audit-entitas" value={entity} onChange={(e) => navigate({ entity: e.target.value })}>
              <option value="">Semua entitas</option>
              {entitasOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </SelectInput>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-aksi">Aksi</Label>
            <SelectInput id="audit-aksi" value={action} onChange={(e) => navigate({ action: e.target.value })}>
              <option value="">Semua aksi</option>
              {aksiOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </SelectInput>
          </div>
        </>
      }
    />
  );
}
