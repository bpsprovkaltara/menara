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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bpsprovkaltara/design-system";
import { twMerge } from "tailwind-merge";

const baseCls =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-muted disabled:text-muted-foreground";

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
    ...props
  },
  ref
) {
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
        onValueChange={(nextValue) => notifyChange(fromRadixValue(nextValue))}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          onBlur={notifyBlur}
          className={twMerge(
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

export const Checkbox = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label?: string }
>(function Checkbox({ label, className, ...props }, ref) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <input
        type="checkbox"
        {...props}
        ref={ref}
        className={twMerge(
          "rounded border-input text-primary focus:ring-ring",
          className
        )}
      />
      {label}
    </label>
  );
});
