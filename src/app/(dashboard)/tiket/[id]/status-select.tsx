"use client";

import { SelectInput } from "@/presentation/components/forms/inputs";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { StatusTiket } from "@/generated/prisma/enums";
import { STATUS_TIKET_LABELS } from "@/shared/constants/tiket";

export function StatusSelect({
  tiketId,
  statusSaatIni,
}: {
  tiketId: string;
  statusSaatIni: StatusTiket;
}) {
  const { submit, status, error } = useApiSubmit<{ status: StatusTiket }>({
    url: `/api/v1/tiket/${tiketId}/status`,
    method: "POST",
    refresh: true,
  });

  return (
    <div className="flex items-center gap-3">
      <label className="text-sm font-medium text-foreground" htmlFor="status-tiket">
        Ubah status:
      </label>
      <SelectInput
        id="status-tiket"
        defaultValue={statusSaatIni}
        onChange={(e) => submit({ status: e.target.value as StatusTiket })}
        className="w-48"
      >
        {Object.entries(STATUS_TIKET_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectInput>
      {status === "loading" ? (
        <span className="text-xs text-muted-foreground">Menyimpan…</span>
      ) : null}
      <StatusBanner status={status} error={error} successMessage="Status diperbarui." />
    </div>
  );
}
