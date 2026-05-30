"use client";

import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Button } from "@bpsprovkaltara/design-system";

export function DeletePenetapanButton({
  penetapanId,
}: {
  penetapanId: string;
}) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/penetapan-pak/${penetapanId}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={status === "loading"}
      className="h-auto p-0 text-destructive"
      onClick={() => {
        if (confirm("Hapus penetapan PAK ini?")) submit({});
      }}
    >
      Hapus
    </Button>
  );
}

export function DeleteSkpButton({ skpId }: { skpId: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/skp-tahunan/${skpId}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      loading={status === "loading"}
      className="h-auto p-0 text-destructive"
      onClick={() => {
        if (confirm("Hapus predikat SKP ini?")) submit({});
      }}
    >
      Hapus
    </Button>
  );
}
