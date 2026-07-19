"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  cn,
} from "@bpsprovkaltara/design-system";
import { drawerSlide, staggerContainer, staggerItem } from "@/shared/lib/motion";

/**
 * Right-side drawer wrapper for heavy forms (many fields). Keeps the list
 * behind it visible (context preserved) while giving full vertical scroll
 * room. Uncontrolled via `trigger`, or controlled via `open`/`onOpenChange`.
 *
 * `children` may be a render function receiving a `close()` callback.
 */
export function FormDrawer({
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
    <Sheet open={open} onOpenChange={setOpen}>
      {trigger && <SheetTrigger asChild>{trigger}</SheetTrigger>}
      <SheetContent
        side="right"
        className={cn(
          "flex w-full flex-col gap-0 p-0 sm:max-w-xl lg:max-w-2xl",
          className
        )}
      >
        <motion.div
          className="flex h-full flex-col"
          variants={drawerSlide}
          initial="initial"
          animate="animate"
        >
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="flex h-full flex-col"
          >
            <motion.div variants={staggerItem}>
              <SheetHeader className="border-b border-border px-6 py-4">
                <SheetTitle>{title}</SheetTitle>
                {description && <SheetDescription>{description}</SheetDescription>}
              </SheetHeader>
            </motion.div>
            <motion.div
              variants={staggerItem}
              className="flex-1 overflow-y-auto px-6 py-5"
            >
              {typeof children === "function" ? children(close) : children}
            </motion.div>
          </motion.div>
        </motion.div>
      </SheetContent>
    </Sheet>
  );
}
