"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import { Label } from "@/presentation/components/ui/label";

type FormFieldControl = {
  id: string;
  describedBy?: string;
  invalid: boolean;
};

const FormFieldContext = createContext<FormFieldControl | null>(null);

/**
 * Atribut aksesibilitas dari `FormField` terdekat untuk satu kontrol input:
 * `id` yang dirujuk label, `aria-describedby` ke hint/error, `aria-invalid`.
 * Prop eksplisit dari pemanggil selalu menang.
 */
export function useFormFieldProps<
  P extends {
    id?: string;
    "aria-describedby"?: string;
    "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
  },
>(props: P): P {
  const field = useContext(FormFieldContext);
  if (!field) return props;
  return {
    ...props,
    id: props.id ?? field.id,
    "aria-describedby": props["aria-describedby"] ?? field.describedBy,
    "aria-invalid": props["aria-invalid"] ?? (field.invalid || undefined),
  };
}

/**
 * Pembungkus satu field form: label di atas, child input di tengah,
 * pesan bantuan atau error di bawah. Input dari `./inputs` membaca konteks
 * ini sehingga nama aksesibelnya = teks label.
 */
export function FormField({
  label,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-1.5">
      {label ? (
        <Label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-0.5 text-destructive">
              *
            </span>
          ) : null}
        </Label>
      ) : null}
      <FormFieldContext.Provider
        value={{
          id,
          describedBy: message ? messageId : undefined,
          invalid: Boolean(error),
        }}
      >
        {children}
      </FormFieldContext.Provider>
      {hint && !error ? (
        <p id={messageId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={messageId}
          className="text-xs text-destructive animate-in fade-in-0 slide-in-from-top-1 duration-150 ease-out"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
