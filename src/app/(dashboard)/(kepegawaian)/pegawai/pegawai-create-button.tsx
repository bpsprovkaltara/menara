"use client";

import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import {
  PegawaiFormSheet,
} from "./pegawai-form-drawer";
import type { PegawaiFormOptions } from "./pegawai-form-shared";

export function PegawaiCreateButton({
  options,
}: {
  options: PegawaiFormOptions;
}) {
  return (
    <PegawaiFormSheet
      options={options}
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>Tambah Pegawai</Button>
      }
    />
  );
}
