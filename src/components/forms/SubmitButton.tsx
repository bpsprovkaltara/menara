import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button } from "@bpsprovkaltara/design-system";

export function SubmitButton({
  isSubmitting,
  children,
  ...props
}: {
  isSubmitting?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      type="submit"
      loading={isSubmitting}
      {...props}
      disabled={isSubmitting || props.disabled}
    >
      {children}
    </Button>
  );
}
