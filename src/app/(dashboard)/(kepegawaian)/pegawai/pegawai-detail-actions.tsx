import { Pencil } from "lucide-react";
import { AppLinkButton } from "@/presentation/lib/ds-link";

export function PegawaiDetailActions({ pegawaiId }: { pegawaiId: string }) {
  return (
    <AppLinkButton
      href={`/pegawai/${pegawaiId}/edit`}
      variant="outline"
      size="sm"
      iconLeft={<Pencil className="h-4 w-4" />}
    >
      Edit
    </AppLinkButton>
  );
}
