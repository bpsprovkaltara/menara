import type { ReactNode } from "react";
import { Button, type ButtonProps } from "@/presentation/components/ui/button";

type NativeButtonProps = Extract<ButtonProps, { asChild?: false }>;

export function SubmitButton({
  isSubmitting,
  children,
  ...props
}: {
  isSubmitting?: boolean;
  children: ReactNode;
} & Omit<NativeButtonProps, "loading" | "children" | "type">) {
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
