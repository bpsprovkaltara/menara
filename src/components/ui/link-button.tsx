import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "default" | "outline" | "ghost" | "nav";
type Size = "xs" | "sm";

/**
 * Link bergaya Button dari design system.
 *
 * Konvensi (fungsi → variant):
 * - CTA create/navigasi utama: `default` + `size="sm"` + `iconLeft={<Plus />}`
 * - Aksi sekunder / chip nonaktif: `outline` (+ `iconLeft` bila ada ikon bermakna)
 * - Filter chip aktif (tahun/periode/status): `default`
 * - Entri modul di PageHeader: `nav` + `iconRight={<ArrowRight />}`
 * - Aksi sekunder modul di PageHeader: `outline` + `iconLeft`
 * - Aksi SectionCard: `outline` + `size="sm"` + icon
 * - Import di PageHeader: Button `outline` + `size="sm"` + Upload
 * - Kembali: pakai `BackLink`, bukan LinkButton
 */
// Regenerate if design system updates:
//   node -e "const {buttonVariants}=require('./node_modules/@bpsprovkaltara/design-system/dist/index.cjs'); console.log(buttonVariants({variant:'default',size:'sm'}))"
const CLASSES: Record<`${Variant}/${Size}`, string> = {
  "default/sm":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 select-none bg-primary text-primary-foreground shadow-elevation-2 hover:bg-primary/90 hover:shadow-elevation-3 hover:-translate-y-px active:translate-y-0 active:shadow-elevation-1 h-8 px-3 text-body-sm gap-1.5 [&_svg]:size-3.5",
  "outline/sm":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 select-none border border-border-default bg-transparent text-content-primary hover:bg-surface-sunken hover:border-border-strong h-8 px-3 text-body-sm gap-1.5 [&_svg]:size-3.5",
  "ghost/sm":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 select-none text-content-primary hover:bg-surface-sunken h-8 px-3 text-body-sm gap-1.5 [&_svg]:size-3.5",
  "default/xs":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 select-none bg-primary text-primary-foreground shadow-elevation-2 hover:bg-primary/90 hover:shadow-elevation-3 hover:-translate-y-px active:translate-y-0 active:shadow-elevation-1 h-6 px-2 text-[11px] gap-1 [&_svg]:size-3",
  "outline/xs":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 select-none border border-border-default bg-transparent text-content-primary hover:bg-surface-sunken hover:border-border-strong h-6 px-2 text-[11px] gap-1 [&_svg]:size-3",
  "ghost/xs":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4 select-none text-content-primary hover:bg-surface-sunken h-6 px-2 text-[11px] gap-1 [&_svg]:size-3",
  // Variant lokal (bukan dari DS): entri navigasi utama modul — bg brand subtle.
  "nav/sm":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 select-none bg-brand-primary/10 text-brand-primary ring-1 ring-inset ring-brand-primary/15 hover:bg-brand-primary/15 h-8 px-3 text-body-sm gap-1.5 [&_svg]:size-3.5",
  "nav/xs":
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium rounded-md transition-all duration-fast ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 select-none bg-brand-primary/10 text-brand-primary ring-1 ring-inset ring-brand-primary/15 hover:bg-brand-primary/15 h-6 px-2 text-[11px] gap-1 [&_svg]:size-3",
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
  const base = CLASSES[`${variant}/${size}`];
  return (
    <Link className={className ? `${base} ${className}` : base} {...props}>
      {iconLeft}
      {children}
      {iconRight}
    </Link>
  );
}
