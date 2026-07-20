import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { buttonVariants, cn } from "@bpsprovkaltara/design-system";

type DsVariant = "default" | "outline" | "ghost";
type Variant = DsVariant | "nav";
type Size = "xs" | "sm";

/**
 * Next.js `Link` styled with DS `buttonVariants`.
 * Variant `nav` is Menara-only (modul entry chips); all others come from DS.
 */
const NAV_CLASSES: Record<Size, string> = {
  sm: "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 select-none bg-brand-primary/10 text-brand-primary ring-1 ring-inset ring-brand-primary/15 hover:bg-brand-primary/15 h-8 px-3 text-body-sm gap-1.5 [&_svg]:size-3.5",
  xs: "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 select-none bg-brand-primary/10 text-brand-primary ring-1 ring-inset ring-brand-primary/15 hover:bg-brand-primary/15 h-6 px-2 text-[11px] gap-1 [&_svg]:size-3",
};

type LinkButtonProps = ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
};

export function LinkButton({
  variant = "default",
  size = "sm",
  iconLeft,
  iconRight,
  children,
  className,
  ...props
}: LinkButtonProps) {
  const classes =
    variant === "nav"
      ? cn(NAV_CLASSES[size], className)
      : cn(buttonVariants({ variant, size }), className);

  return (
    <Link className={classes} {...props}>
      {iconLeft}
      {children}
      {iconRight}
    </Link>
  );
}
