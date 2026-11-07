"use client";

import { Label } from "@/presentation/components/ui/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/presentation/components/ui/radio-group";

/** Pilihan tunggal berlabel, mengikuti pola `pegawai-sync-button.tsx`. */
export function PilihanRadio<T extends string>({
  legend,
  value,
  onChange,
  pilihan,
  disabled,
}: {
  legend: string;
  value: T;
  onChange: (next: T) => void;
  pilihan: ReadonlyArray<{ value: T; label: string; keterangan?: string }>;
  disabled?: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <RadioGroup
        value={value}
        disabled={disabled}
        onValueChange={(next: string) => onChange(next as T)}
        className="space-y-2"
      >
        {pilihan.map((p) => (
          <Label
            key={p.value}
            className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 font-normal"
          >
            <RadioGroupItem value={p.value} className="mt-0.5" />
            <span className="text-sm">
              <strong>{p.label}</strong>
              {p.keterangan && (
                <span className="block text-xs text-content-tertiary">{p.keterangan}</span>
              )}
            </span>
          </Label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
