"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bpsprovkaltara/design-system";
import { dialogPop, tapScale } from "@/shared/lib/motion";

/**
 * Confirmation dialog for destructive actions. Replaces native `confirm()`.
 * The `trigger` can be any single element (an icon button in a table, or a
 * text/link button), so it adapts to each call site.
 */
export function ConfirmDeleteDialog({
  trigger,
  title = "Hapus data ini?",
  description = "Tindakan ini tidak dapat dibatalkan.",
  confirmLabel = "Hapus",
  onConfirm,
  loading = false,
  error = null,
}: {
  trigger: ReactNode;
  title?: string;
  description?: string;
  confirmLabel?: string;
  /** Return `false` untuk membatalkan penutupan dialog (mis. aksi gagal). */
  onConfirm: () => boolean | void | Promise<boolean | void>;
  loading?: boolean;
  /** Pesan kegagalan aksi; tampil di dalam dialog agar tidak gagal senyap. */
  error?: string | null;
}) {
  const [open, setOpen] = useState(false);

  async function handleConfirm() {
    const hasil = await onConfirm();
    if (hasil !== false) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <motion.div
          variants={dialogPop}
          initial="initial"
          animate="animate"
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {open && error && (
            <Alert variant="danger">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <motion.div whileTap={tapScale}>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Batal
              </Button>
            </motion.div>
            <motion.div whileTap={tapScale}>
              <Button
                type="button"
                variant="destructive"
                loading={loading}
                onClick={handleConfirm}
              >
                {confirmLabel}
              </Button>
            </motion.div>
          </DialogFooter>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
