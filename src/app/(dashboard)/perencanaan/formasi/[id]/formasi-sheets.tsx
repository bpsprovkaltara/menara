"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { KebutuhanForm } from "./kebutuhan/kebutuhan-form";
import { PenugasanForm } from "./penugasan/penugasan-form";

export function KebutuhanFormSheetButton({
  formasiId,
  jabatanNama,
  jenjangOptions,
  defaults,
  label = "Set Kebutuhan",
  triggerVariant = "outline",
  showIcon = true,
}: {
  formasiId: string;
  jabatanNama: string;
  jenjangOptions: { id: string; nama: string }[];
  defaults: {
    tahun: number;
    kebutuhan: number;
    detail: { jenjangJabatanId: string; jumlah: number }[];
  };
  label?: string;
  triggerVariant?: "outline" | "ghost";
  showIcon?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <FormSheet
      open={open}
      onOpenChange={setOpen}
      title={label === "Ubah" ? `Ubah Kebutuhan ${defaults.tahun}` : "Set Kebutuhan Pegawai"}
      description={`Tetapkan angka kebutuhan tahunan untuk ${jabatanNama}.`}
      trigger={
        <Button
          type="button"
          variant={triggerVariant}
          size="sm"
          iconLeft={showIcon ? <Plus className="h-4 w-4" /> : undefined}
        >
          {label}
        </Button>
      }
    >
      {open ? (
        <KebutuhanForm
          formasiId={formasiId}
          jenjangOptions={jenjangOptions}
          defaults={defaults}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </FormSheet>
  );
}

export function PenugasanFormSheetButton({
  formasiId,
  jabatanNama,
  pegawaiOptions,
  label = "Tambah Penugasan",
}: {
  formasiId: string;
  jabatanNama: string;
  pegawaiOptions: { id: string; nama: string; nip: string }[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <FormSheet
      open={open}
      onOpenChange={setOpen}
      title="Tambah Penugasan Jabatan"
      description={`Tugaskan pegawai aktif pada formasi ${jabatanNama}.`}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          iconLeft={<Plus className="h-4 w-4" />}
        >
          {label}
        </Button>
      }
    >
      {open ? (
        <PenugasanForm
          formasiId={formasiId}
          pegawaiOptions={pegawaiOptions}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      ) : null}
    </FormSheet>
  );
}
