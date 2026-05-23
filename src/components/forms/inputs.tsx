import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { twMerge } from "tailwind-merge";

const baseCls =
  "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500";

export const TextInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function TextInput({ className, type = "text", ...props }, ref) {
  return (
    <input
      type={type}
      {...props}
      ref={ref}
      className={twMerge(baseCls, className)}
    />
  );
});

export const NumberInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function NumberInput({ className, ...props }, ref) {
  return (
    <input
      type="number"
      {...props}
      ref={ref}
      className={twMerge(baseCls, className)}
    />
  );
});

export const DateInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function DateInput({ className, ...props }, ref) {
  return (
    <input
      type="date"
      {...props}
      ref={ref}
      className={twMerge(baseCls, className)}
    />
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 3, ...props }, ref) {
  return (
    <textarea
      rows={rows}
      {...props}
      ref={ref}
      className={twMerge(baseCls, className)}
    />
  );
});

export const SelectInput = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function SelectInput({ className, children, ...props }, ref) {
  return (
    <select
      {...props}
      ref={ref}
      className={twMerge(baseCls, "bg-white", className)}
    >
      {children}
    </select>
  );
});

export const Checkbox = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label?: string }
>(function Checkbox({ label, className, ...props }, ref) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
      <input
        type="checkbox"
        {...props}
        ref={ref}
        className={twMerge(
          "rounded border-gray-300 text-blue-600 focus:ring-blue-500",
          className
        )}
      />
      {label}
    </label>
  );
});
