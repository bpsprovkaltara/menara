import type { ReactNode } from "react";
import { FileImage, FileText, type LucideIcon } from "lucide-react";
import { cn } from "@/presentation/lib/utils";
import { fmtUkuran } from "@/shared/constants/layanan";
import { MIME_BOLEH_INLINE, MIME_DOCX } from "@/shared/utils/lampiran";

export interface JenisBerkas {
  label: string;
  Ikon: LucideIcon;
  /** Hanya PDF, JPEG, dan PNG yang boleh dibuka inline; DOCX selalu diunduh. */
  bisaDilihat: boolean;
}

/** Tipe untuk tampilan. `File.type` bisa kosong (mis. DOCX di beberapa OS), jadi ekstensi jadi cadangan. */
export function jenisBerkas(mime: string, nama: string): JenisBerkas {
  const ext = nama.slice(nama.lastIndexOf(".") + 1).toLowerCase();
  if (mime === MIME_DOCX || ext === "docx") return { label: "DOCX", Ikon: FileText, bisaDilihat: false };
  if (mime === "image/png" || ext === "png") return { label: "PNG", Ikon: FileImage, bisaDilihat: true };
  if (mime === "image/jpeg" || ext === "jpg" || ext === "jpeg") {
    return { label: "JPEG", Ikon: FileImage, bisaDilihat: true };
  }
  return { label: "PDF", Ikon: FileText, bisaDilihat: MIME_BOLEH_INLINE.includes(mime as never) };
}

/** Satu berkas: ikon tipe, nama, tipe · ukuran, dan slot aksi (lihat/unduh atau hapus). */
export function BarisBerkas({
  nama,
  mime,
  ukuran,
  aksi,
  className,
}: {
  nama: string;
  mime: string;
  ukuran: number;
  aksi?: ReactNode;
  className?: string;
}) {
  const { label, Ikon } = jenisBerkas(mime, nama);
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border-subtle bg-card px-3 py-2",
        className,
      )}
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-content-secondary"
      >
        <Ikon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{nama}</span>
        <span className="block text-xs text-muted-foreground">
          {label} · {fmtUkuran(ukuran)}
        </span>
      </span>
      {aksi && <span className="flex shrink-0 items-center gap-1">{aksi}</span>}
    </div>
  );
}
