"use client";

import { Toaster, TooltipProvider } from "@bpsprovkaltara/design-system";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      {children}
      <Toaster />
    </TooltipProvider>
  );
}
