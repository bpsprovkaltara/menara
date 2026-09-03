"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  cn,
} from "@bpsprovkaltara/design-system";
import { dialogPop } from "@/shared/lib/motion";

/**
 * Centered modal wrapper for create/edit forms. Works either uncontrolled
 * (pass a `trigger`) or controlled (pass `open` + `onOpenChange`).
 *
 * `children` may be a render function receiving a `close()` callback so the
 * inner form can dismiss the dialog after a successful submit.
 */
export function FormDialog({
  trigger,
  title,
  description,
  children,
  className,
  open: openProp,
  onOpenChange,
}: {
  trigger?: ReactNode;
  title: string;
  description?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : internalOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        className={cn("max-h-[85vh] overflow-y-auto sm:max-w-lg", className)}
      >
        <motion.div
          variants={dialogPop}
          initial="initial"
          animate="animate"
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {typeof children === "function" ? children(close) : children}
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
