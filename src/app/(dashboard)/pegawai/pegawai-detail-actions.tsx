import { Pencil } from "lucide-react";
import { LinkButton } from "@bpsprovkaltara/design-system";

export function PegawaiDetailActions({ pegawaiId }: { pegawaiId: string }) {
  return (
    <LinkButton
      href={`/pegawai/${pegawaiId}/edit`}
      variant="outline"
      size="sm"
      iconLeft={<Pencil className="h-4 w-4" />}
    >
      Edit
    </LinkButton>
  );
}
