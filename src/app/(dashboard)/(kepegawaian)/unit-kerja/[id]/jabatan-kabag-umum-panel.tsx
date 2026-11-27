"use client";

import { useState } from "react";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { FormField } from "@/presentation/components/forms/FormField";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

const KOSONG = "";

/**
 * Jabatan yang berperan sebagai Kepala Bagian Umum (khusus satker provinsi).
 * Pemangku jabatan ini dikenali sebagai Kepala Bagian Umum pada pembacaan tiket.
 */
export function JabatanKabagUmumPanel({
  unitId,
  jabatanKabagUmumId,
  namaJabatan,
  opsi,
}: {
  unitId: string;
  jabatanKabagUmumId: string | null;
  namaJabatan: string | null;
  opsi: Array<{ id: string; nama: string }>;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs text-muted-foreground">Jabatan Kepala Bagian Umum</p>
        <p className="mt-1 text-sm text-content-primary">
          {namaJabatan ?? <StatusBadge variant="outline">Belum ditentukan</StatusBadge>}
        </p>
      </div>
      <FormSheet
        trigger={<Button variant="outline" size="sm">Atur Jabatan Kabag Umum</Button>}
        title="Jabatan Kepala Bagian Umum"
        description="Pemangku jabatan ini dikenali sebagai Kepala Bagian Umum pada layanan tiket."
      >
        {(close) => (
          <Form unitId={unitId} awal={jabatanKabagUmumId} opsi={opsi} onDone={close} />
        )}
      </FormSheet>
    </div>
  );
}

function Form({
  unitId,
  awal,
  opsi,
  onDone,
}: {
  unitId: string;
  awal: string | null;
  opsi: Array<{ id: string; nama: string }>;
  onDone: () => void;
}) {
  const [dipilih, setDipilih] = useState(awal ?? KOSONG);
  const submit = useApiSubmit<{ jabatanId: string | null }>({
    url: `/api/v1/unit-kerja/${unitId}/jabatan-kabag-umum`,
    method: "PUT",
    refresh: true,
    onSuccess: onDone,
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit.submit({ jabatanId: dipilih === KOSONG ? null : dipilih });
      }}
      className="space-y-6"
    >
      <StatusBanner status={submit.status} error={submit.error} />
      <FormField label="Jabatan" hint="Kosongkan bila tidak ada yang berperan sebagai Kepala Bagian Umum.">
        <SelectInput value={dipilih} onChange={(e) => setDipilih(e.target.value)}>
          <option value={KOSONG}>— Belum ditentukan —</option>
          {opsi.map((j) => (
            <option key={j.id} value={j.id}>{j.nama}</option>
          ))}
        </SelectInput>
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={submit.status === "loading"}>Simpan</SubmitButton>
      </div>
    </form>
  );
}
