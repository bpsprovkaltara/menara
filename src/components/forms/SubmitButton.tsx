import type { ButtonHTMLAttributes, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { Loader2 } from "lucide-react";

export function SubmitButton({
  isSubmitting,
  children,
  className,
  ...props
}: {
  isSubmitting?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="submit"
      {...props}
      disabled={isSubmitting || props.disabled}
      className={twMerge(
        "inline-flex items-center justify-center gap-2 bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed",
        className
      )}
    >
      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
