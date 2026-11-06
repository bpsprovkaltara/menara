"use client";

import {
  Children,
  forwardRef,
  isValidElement,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type InputHTMLAttributes,
  type Key,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Checkbox as DsCheckbox } from "@/presentation/components/ui/checkbox";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import { Input as DsInput } from "@/presentation/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { Textarea as DsTextarea } from "@/presentation/components/ui/textarea";
import { cn } from "@/presentation/lib/utils";
import { useFormFieldProps } from "./FormField";

type SelectOption = {
  key: Key;
  value: string;
  label: ReactNode;
  disabled: boolean;
};

function getOptionLabel(children: ReactNode, label?: string): ReactNode {
  return label ?? children;
}

function getSelectOptions(children: ReactNode): SelectOption[] {
  return Children.toArray(children).flatMap((child, index) => {
    if (!isValidElement(child) || child.type !== "option") return [];

    const props = child.props as {
      value?: string | number | readonly string[];
      label?: string;
      disabled?: boolean;
      children?: ReactNode;
    };
    const fallbackValue =
      typeof props.children === "string" ? props.children : String(index);
    const rawValue = props.value ?? fallbackValue;
    const value = Array.isArray(rawValue) ? rawValue.join(",") : String(rawValue);

    return [
      {
        key: child.key ?? value,
        value,
        label: getOptionLabel(props.children, props.label),
        disabled: Boolean(props.disabled),
      },
    ];
  });
}

function toStringValue(
  value: SelectHTMLAttributes<HTMLSelectElement>["value"]
): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value === undefined || value === null ? "" : String(value);
}

function parseDateString(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function formatDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Text / email / password / search — styled via design-system Input. */
export const TextInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function TextInput({ className, type = "text", ...rest }, ref) {
  const props = useFormFieldProps(rest);
  return (
    <DsInput
      type={type}
      {...props}
      ref={ref}
      className={cn("bg-background", className)}
    />
  );
});

export const NumberInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function NumberInput({ className, ...rest }, ref) {
  const props = useFormFieldProps(rest);
  return (
    <DsInput
      type="number"
      {...props}
      ref={ref}
      className={cn("bg-background", className)}
    />
  );
});

/**
 * Date field backed by design-system DatePicker.
 * Keeps a hidden native input so react-hook-form `register()` and
 * server-action forms continue to receive `yyyy-MM-dd` strings.
 */
export const DateInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function DateInput(
  {
    className,
    value,
    defaultValue,
    disabled,
    id,
    name,
    onBlur,
    onChange,
    ...props
  },
  ref
) {
  const hiddenRef = useRef<HTMLInputElement | null>(null);
  const defaultStr =
    defaultValue === undefined || defaultValue === null
      ? ""
      : String(defaultValue);
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultStr);
  const stringValue = isControlled ? String(value ?? "") : internalValue;

  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      hiddenRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  useLayoutEffect(() => {
    if (!isControlled && hiddenRef.current) {
      const next = hiddenRef.current.value;
      if (next !== internalValue) setInternalValue(next);
    }
    if (isControlled && hiddenRef.current) {
      hiddenRef.current.value = stringValue;
    }
  }, [isControlled, internalValue, stringValue]);

  const notifyChange = (nextValue: string) => {
    if (!isControlled) setInternalValue(nextValue);
    if (hiddenRef.current) {
      hiddenRef.current.value = nextValue;
      onChange?.({
        target: hiddenRef.current,
        currentTarget: hiddenRef.current,
      } as ChangeEvent<HTMLInputElement>);
    }
  };

  const notifyBlur = () => {
    if (!hiddenRef.current) return;
    onBlur?.({
      target: hiddenRef.current,
      currentTarget: hiddenRef.current,
    } as FocusEvent<HTMLInputElement>);
  };

  return (
    <>
      <input
        {...props}
        ref={setRefs}
        // Not type="hidden": there defaultValue IS the value, so React reset the
        // picked date on every re-render and RHF `required` saw an empty field.
        type="text"
        hidden
        id={id}
        name={name}
        disabled={disabled}
        defaultValue={isControlled ? undefined : defaultStr}
        value={isControlled ? stringValue : undefined}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
      />
      <div onBlur={notifyBlur}>
        <DatePicker
          date={parseDateString(stringValue)}
          onChange={(date) => notifyChange(date ? formatDateString(date) : "")}
          disabled={disabled}
          className={cn("w-full", className)}
          clearable
        />
      </div>
    </>
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 3, ...rest }, ref) {
  const props = useFormFieldProps(rest);
  return (
    <DsTextarea
      rows={rows}
      {...props}
      ref={ref}
      className={cn("bg-background", className)}
    />
  );
});

export const SelectInput = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function SelectInput(
  {
    className,
    children,
    value,
    defaultValue,
    disabled,
    id,
    name,
    onBlur,
    onChange,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledby,
    "aria-describedby": ariaDescribedby,
    "aria-invalid": ariaInvalid,
    ...props
  },
  ref
) {
  const field = useFormFieldProps({
    id,
    "aria-describedby": ariaDescribedby,
    "aria-invalid": ariaInvalid,
  });
  const emptyValue = `${useId()}-empty`;
  const hiddenRef = useRef<HTMLSelectElement | null>(null);
  const options = useMemo(() => getSelectOptions(children), [children]);
  const firstValue = options[0]?.value ?? "";
  const defaultSelectValue =
    defaultValue !== undefined ? toStringValue(defaultValue) : firstValue;
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultSelectValue);
  const selectedValue = isControlled ? toStringValue(value) : internalValue;

  const setRefs = useCallback(
    (node: HTMLSelectElement | null) => {
      hiddenRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref]
  );

  useLayoutEffect(() => {
    if (!isControlled && hiddenRef.current) {
      setInternalValue(hiddenRef.current.value);
    }
    if (isControlled && hiddenRef.current) {
      hiddenRef.current.value = selectedValue;
    }
  }, [isControlled, selectedValue]);

  const toRadixValue = (nextValue: string) =>
    nextValue === "" ? emptyValue : nextValue;

  const fromRadixValue = (nextValue: string) =>
    nextValue === emptyValue ? "" : nextValue;

  const notifyChange = (nextValue: string) => {
    if (!isControlled) setInternalValue(nextValue);

    if (hiddenRef.current) {
      hiddenRef.current.value = nextValue;
      onChange?.({
        target: hiddenRef.current,
        currentTarget: hiddenRef.current,
      } as ChangeEvent<HTMLSelectElement>);
    }
  };

  const notifyBlur = () => {
    if (!hiddenRef.current) return;
    onBlur?.({
      target: hiddenRef.current,
      currentTarget: hiddenRef.current,
    } as FocusEvent<HTMLSelectElement>);
  };

  return (
    <>
      <select
        {...props}
        ref={setRefs}
        name={name}
        disabled={disabled}
        defaultValue={defaultSelectValue}
        tabIndex={-1}
        aria-hidden="true"
        hidden
      >
        {children}
      </select>
      <Select
        value={toRadixValue(selectedValue)}
        onValueChange={(nextValue: string) => {
          // Radix items never carry "" (the empty choice uses emptyValue), so a raw ""
          // is Radix's hidden native select resetting before its options register,
          // e.g. an edit dialog opening with a non-first default. Ignore it.
          if (nextValue === "") return;
          notifyChange(fromRadixValue(nextValue));
        }}
        disabled={disabled}
      >
        <SelectTrigger
          id={field.id}
          // Nama aksesibel milik kontrol yang terlihat, bukan <select> tersembunyi.
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          aria-describedby={field["aria-describedby"]}
          aria-invalid={field["aria-invalid"]}
          onBlur={notifyBlur}
          className={cn(
            "min-h-10 bg-background text-foreground shadow-none",
            className
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.key}
              value={toRadixValue(option.value)}
              disabled={option.disabled}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
});

/**
 * Checkbox backed by design-system (Radix) with native input compatibility
 * for react-hook-form `register()` and server-action form posts.
 */
export const Checkbox = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label?: string }
>(function Checkbox(
  {
    label,
    className,
    onChange,
    onBlur,
    checked,
    defaultChecked,
    disabled,
    ...props
  },
  ref
) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const checkboxId = useId();
  const isControlled = checked !== undefined;
  const [uncontrolled, setUncontrolled] = useState(Boolean(defaultChecked));
  const isChecked = isControlled ? Boolean(checked) : uncontrolled;

  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
      if (!isControlled && node) {
        setUncontrolled(node.checked);
        // react-hook-form may set `.checked` right after attaching the ref
        queueMicrotask(() => {
          if (inputRef.current) setUncontrolled(inputRef.current.checked);
        });
      }
    },
    [isControlled, ref]
  );

  const setChecked = (next: boolean) => {
    const el = inputRef.current;
    if (!el) return;
    el.checked = next;
    if (!isControlled) setUncontrolled(next);
    onChange?.({
      target: el,
      currentTarget: el,
    } as ChangeEvent<HTMLInputElement>);
  };

  return (
    <div className="inline-flex items-center gap-2 text-sm text-foreground">
      <input
        type="checkbox"
        {...props}
        ref={setRefs}
        {...(isControlled
          ? {
              checked: Boolean(checked),
              readOnly: true,
              onChange: () => {
                /* driven by DsCheckbox */
              },
            }
          : {
              defaultChecked,
              onChange: (event: ChangeEvent<HTMLInputElement>) => {
                setUncontrolled(event.target.checked);
                onChange?.(event);
              },
            })}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onBlur={onBlur}
      />
      <DsCheckbox
        id={checkboxId}
        checked={isChecked}
        disabled={disabled}
        className={className}
        onCheckedChange={(next: boolean | "indeterminate") => setChecked(next === true)}
      />
      {/* <label>, bukan <button>: satu tab stop, klik label tetap mencentang. */}
      {label ? (
        <label
          htmlFor={checkboxId}
          className="cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
        >
          {label}
        </label>
      ) : null}
    </div>
  );
});
