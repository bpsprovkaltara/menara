// Status label + color mappings (blueprint §17). Pure, framework-free — usable
// from both Server Components (the usulan list page) and Client Components.

export type VariantKey =
  | "default"
  | "secondary"
  | "outline"
  | "destructive"
  | "approved"
  | "pending"
  | "draft"
  | "revised";

export function statusUsulanVariant(status: string): VariantKey {
  switch (status) {
    case "DRAFT": return "draft";
    case "SIAP_VERIFIKASI": return "pending";
    case "SIAP_USUL": return "secondary";
    case "DIUSULKAN": return "approved";
    case "DITOLAK": return "destructive";
    default: return "outline";
  }
}

export function statusUsulanLabel(status: string): string {
  switch (status) {
    case "DRAFT": return "Draft";
    case "SIAP_VERIFIKASI": return "Siap Verifikasi";
    case "SIAP_USUL": return "Siap Usul";
    case "DIUSULKAN": return "Diusulkan";
    case "DITOLAK": return "Ditolak";
    default: return status;
  }
}

export function statusDokumenVariant(status: string): VariantKey {
  return status === "LENGKAP" ? "approved" : "pending";
}

export function statusUjiKompetensiVariant(status: string): VariantKey {
  switch (status) {
    case "TIDAK_PERLU": return "outline";
    case "PERLU": return "secondary"; // purple-ish
    case "LULUS": return "approved";
    default: return "outline";
  }
}
