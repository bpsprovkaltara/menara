"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { Button } from "@bpsprovkaltara/design-system";

export function FormasiFilterBar({
  satkerOptions,
}: {
  satkerOptions: { id: string; nama: string }[];
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [search, setSearch] = useState(sp.get("search") ?? "");

  function navigate(patch: Record<string, string>) {
    const params = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    params.delete("page");
    router.push(`/perencanaan/formasi?${params.toString()}`);
  }

  const hasFilter =
    !!sp.get("search") || !!sp.get("satkerId") || !!sp.get("jenisJabatan");

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search });
        }}
      >
        <TextInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama jabatan…"
          className="w-64"
        />
      </form>

      <SelectInput
        className="w-auto"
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

      <SelectInput
        className="w-auto"
        value={sp.get("jenisJabatan") ?? ""}
        onChange={(e) => navigate({ jenisJabatan: e.target.value })}
      >
        <option value="">Semua Jenis Jabatan</option>
        {Object.entries(JENIS_JABATAN_LABELS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </SelectInput>

      {hasFilter && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push("/perencanaan/formasi")}
        >
          Reset
        </Button>
      )}
    </div>
  );
}
