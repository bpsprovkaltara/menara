import * as React from "react";
import {
  PageHeader as DsPageHeader,
  cn,
} from "@bpsprovkaltara/design-system";

interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

/**
 * Thin Menara wrapper around DS `PageHeader`.
 * Adds Fraunces (`.font-display`) on the title via a descendant selector —
 * the only Menara-specific delta.
 */
export function PageHeader({
  title,
  description,
  action,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <DsPageHeader
      title={title}
      description={description}
      action={action}
      className={cn("[&_h1]:font-display", className)}
      {...props}
    />
  );
}
