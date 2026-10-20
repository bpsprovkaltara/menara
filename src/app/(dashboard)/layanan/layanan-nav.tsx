"use client";

import type { ComponentProps } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ModuleNav } from "@/presentation/components/layout/module-nav";
import { pathTabLayanan } from "@/shared/constants/layanan";

type Props = Pick<ComponentProps<typeof ModuleNav>, "tabs" | "navItems" | "role">;

/** ModuleNav Layanan; tab aktif mengikuti asal detail tiket (`?dari=antrean`). */
export function LayananNav(props: Props) {
  const tabPathname = pathTabLayanan(usePathname(), useSearchParams().get("dari"));
  return (
    <ModuleNav {...props} label="Layanan Kepegawaian" icon="layanan" tabPathname={tabPathname} />
  );
}
