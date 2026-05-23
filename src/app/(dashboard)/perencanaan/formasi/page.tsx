import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma, JenisJabatan } from "@/generated/prisma/client";
import { FormasiFilterBar } from "./formasi-filter-bar";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickEnum<T extends Record<string, string>>(
  e: T,
  value: string | undefined
): T[keyof T] | undefined {
  return value && Object.values(e).includes(value)
    ? (value as T[keyof T])
    : undefined;
}

export default async function FormasiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const jenisJabatan = pickEnum(JenisJabatan, pickStr(sp.jenisJabatan));
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);

  const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
  if (search) where.namaJabatan = { contains: search, mode: "insensitive" };
  if (satkerId) where.satkerId = satkerId;
  if (jenisJabatan) where.jenisJabatan = jenisJabatan;

  const [rows, total, satker] = await Promise.all([
    prisma.formasiJabatan.findMany({
      where,
      include: {
        satker: { select: { name: true, kodeBps: true } },
        jenjangJabatan: { select: { nama: true } },
        _count: { select: { kebutuhan: true, penugasan: true } },
      },
      orderBy: [{ satker: { kodeBps: "asc" } }, { namaJabatan: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.formasiJabatan.count({ where }),
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (satkerId) params.set("satkerId", satkerId);
    if (jenisJabatan) params.set("jenisJabatan", jenisJabatan);
    params.set("page", String(target));
    return `/perencanaan/formasi?${params.toString()}`;
  };

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 text-sm text-gray-500 mb-1">
            <Link href="/perencanaan" className="hover:text-gray-800">
              ← Perencanaan
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Formasi Jabatan</h1>
          <p className="text-gray-500 mt-1">
            {total} jabatan terdaftar untuk perencanaan ABK.
          </p>
        </div>
        <Link
          href="/perencanaan/formasi/baru"
          className="inline-flex items-center gap-2 bg-blue-600 text-white text-sm font-medium px-3 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" />
          Tambah Formasi
        </Link>
      </div>

      <FormasiFilterBar
        satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
      />

      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-gray-500">
              <th className="px-4 py-2.5 font-medium">Nama Jabatan</th>
              <th className="px-4 py-2.5 font-medium">Satuan Kerja</th>
              <th className="px-4 py-2.5 font-medium">Jenis</th>
              <th className="px-4 py-2.5 font-medium">Jenjang</th>
              <th className="px-4 py-2.5 font-medium text-center">Kebutuhan</th>
              <th className="px-4 py-2.5 font-medium text-center">Penugasan</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-gray-400"
                >
                  Belum ada formasi jabatan.
                </td>
              </tr>
            )}
            {rows.map((f) => (
              <tr
                key={f.id}
                className="border-t border-gray-100 hover:bg-gray-50"
              >
                <td className="px-4 py-2.5">
                  <Link
                    href={`/perencanaan/formasi/${f.id}`}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    {f.namaJabatan}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-gray-600">
                  {f.satker.name}
                  {f.satker.kodeBps && (
                    <div className="text-xs text-gray-400">
                      {f.satker.kodeBps}
                    </div>
                  )}
                </td>
                <td className="px-4 py-2.5 text-gray-600">
                  {JENIS_JABATAN_LABELS[f.jenisJabatan]}
                </td>
                <td className="px-4 py-2.5 text-gray-600">
                  {f.jenjangJabatan?.nama ?? "-"}
                </td>
                <td className="px-4 py-2.5 text-center text-gray-600">
                  {f._count.kebutuhan}
                </td>
                <td className="px-4 py-2.5 text-center text-gray-600">
                  {f._count.penugasan}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-gray-500">
            Halaman {page} dari {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={pageHref(page - 1)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Sebelumnya
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={pageHref(page + 1)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Berikutnya
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
