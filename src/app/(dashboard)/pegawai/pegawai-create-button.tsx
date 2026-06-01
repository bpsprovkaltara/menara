"use client";

import { Plus } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";
import {
  PegawaiFormDrawer,
  type PegawaiFormOptions,
} from "./pegawai-form-drawer";

export function PegawaiCreateButton({
  options,
}: {
  options: PegawaiFormOptions;
}) {
  return (
    <PegawaiFormDrawer
      mode="create"
      options={options}
      trigger={
        <Button iconLeft={<Plus className="h-4 w-4" />}>Tambah Pegawai</Button>
      }
    />
  );
}
