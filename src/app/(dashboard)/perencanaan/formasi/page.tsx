import { permanentRedirect } from "next/navigation";
import { requirePageRole } from "@/shared/lib/authz";
import { HR_READ_ROLES } from "@/shared/lib/roles";

/**
 * Daftar formasi lama — kini digantikan Peta Jabatan sebagai permukaan
 * tunggal formasi (baca gap + CRUD di halaman yang sama). Redirect permanen
 * agar bookmark dan tautan lama tetap berfungsi.
 */
export default async function FormasiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  await requirePageRole(HR_READ_ROLES);
  const sp = await searchParams;

  // Filter yang namanya sama di halaman tujuan ikut dibawa; `page` tidak,
  // karena Peta Jabatan tidak berpaginasi.
  const forwarded = new URLSearchParams();
  for (const key of ["search", "satkerId", "jenisJabatan"]) {
    const value = sp[key];
    if (typeof value === "string" && value.trim()) forwarded.set(key, value.trim());
  }
  const query = forwarded.toString();

  permanentRedirect(
    query ? `/perencanaan/peta-jabatan?${query}` : "/perencanaan/peta-jabatan"
  );
}
