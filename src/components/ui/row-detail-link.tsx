import Link from "next/link";
import { Eye } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";

/**
 * Afordansi "lihat detail" standar untuk kolom Aksi pada tabel daftar.
 *
 * `label` harus spesifik per baris (mis. "Lihat detail Budi Santoso"), bukan
 * "Lihat" generik — daftar link di screen reader jadi deretan label kembar
 * yang tidak bisa dibedakan.
 */
export function RowDetailLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Button asChild variant="ghost" size="icon-sm">
      <Link href={href} aria-label={label} title={label}>
        <Eye className="h-4 w-4" />
      </Link>
    </Button>
  );
}
