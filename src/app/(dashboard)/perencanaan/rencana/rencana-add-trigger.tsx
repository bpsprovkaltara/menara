"use client";

import { useState, type ComponentProps } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import { RencanaFormSheet } from "./rencana-form-drawer";

type RencanaFormSheetProps = ComponentProps<typeof RencanaFormSheet>;

/**
 * Tombol ikon "+" (primary bila pegawai belum punya rencana, outline bila
 * sudah) dengan tooltip. Drawer dijalankan controlled (`open`/`onOpenChange`)
 * karena membungkus trigger dengan Tooltip tidak kompatibel dengan
 * `SheetTrigger asChild` di `FormSheet` — `TooltipProvider`/`Tooltip` bukan
 * komponen yang meneruskan `onClick`/`ref` lewat Radix Slot, jadi klik tidak
 * pernah sampai ke handler pembuka Sheet bila trigger uncontrolled dipakai.
 */
export function RencanaAddTrigger({
  hasRencana,
  ...drawerProps
}: {
  hasRencana: boolean;
} & Omit<RencanaFormSheetProps, "trigger" | "open" | "onOpenChange">) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon-sm"
              variant={hasRencana ? "outline" : "default"}
              className={
                hasRencana
                  ? "border-primary/40 text-primary hover:border-primary hover:bg-primary/5"
                  : undefined
              }
              aria-label="Buat Rencana"
              onClick={() => setOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Buat Rencana</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <RencanaFormSheet {...drawerProps} open={open} onOpenChange={setOpen} />
    </>
  );
}
