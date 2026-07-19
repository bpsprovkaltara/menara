"use client";

import { Plus } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";
import {
  PegawaiFormDrawer,
} from "./pegawai-form-drawer";
import type { PegawaiFormOptions } from "./pegawai-form-shared";

export function PegawaiCreateButton({
  options,
}: {
  options: PegawaiFormOptions;
}) {
  return (
    <PegawaiFormDrawer
      options={options}
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>Tambah Pegawai</Button>
      }
    />
  );
}
