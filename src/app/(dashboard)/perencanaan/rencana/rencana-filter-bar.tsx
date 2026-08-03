"use client";

import { SelectInput } from "@/components/forms/inputs";
import { useFilterNavigation } from "@/shared/hooks/use-filter-navigation";
import { PageFilterBar } from "@/components/ui/page-filter-bar";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";

export function RencanaFilterBar({
  satkerOptions,
  tahunOptions,
}: {
  satkerOptions: { id: string; nama: string }[];
  tahunOptions: number[];
}) {
  const { navigate, reset, hasFilter, sp } = useFilterNavigation("/perencanaan/rencana");
  const filterActive = hasFilter("tahun", "satkerId", "jenis");

  return (
    <PageFilterBar
      onReset={filterActive ? reset : undefined}
      filters={[
        {
          type: "custom",
          id: "rencana-tahun",
          label: "Tahun",
          content: (
            <SelectInput
              value={sp.get("tahun") ?? ""}
              onChange={(e) => navigate({ tahun: e.target.value })}
            >
              <option value="">Semua Tahun</option>
              {tahunOptions.map((tahun) => (
                <option key={tahun} value={tahun}>
                  {tahun}
                </option>
              ))}
            </SelectInput>
          ),
        },
        {
          type: "custom",
          id: "rencana-satker",
          label: "Satker",
          content: (
            <SelectInput
              value={sp.get("satkerId") ?? ""}
              onChange={(e) => navigate({ satkerId: e.target.value })}
            >
              <option value="">Semua Satker</option>
              {satkerOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </SelectInput>
          ),
        },
        {
          type: "custom",
          id: "rencana-jenis",
          label: "Jenis",
          content: (
            <SelectInput
              value={sp.get("jenis") ?? ""}
              onChange={(e) => navigate({ jenis: e.target.value })}
            >
              <option value="">Semua Jenis</option>
              {Object.entries(JENIS_RENCANA_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectInput>
          ),
        },
      ]}
    />
  );
}
