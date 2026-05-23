import Link from "next/link";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma } from "@/generated/prisma/client";
import { PakPegawaiFilterBar } from "./filter-bar";

const PAGE_SIZE = 20;

function pickStr(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export default async function PakPegawaiListPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const search = pickStr(sp.search);
  const satkerId = pickStr(sp.satkerId);
  const page = Math.max(1, Number(pickStr(sp.page) ?? "1") || 1);
  const tahun = new Date().getFullYear();

  const where: Prisma.PegawaiWhereInput = { deletedAt: null };
  if (search) {
    where.OR = [
      { namaLengkap: { contains: search, mode: "insensitive" } },
      { nip: { contains: search, mode: "insensitive" } },
    ];
  }
  if (satkerId) where.unitKerjaId = satkerId;

  const [rows, total, satker] = await Promise.all([
    prisma.pegawai.findMany({
      where,
      include: {
        jenjangJabatan: { select: { nama: true } },
        golonganRef: { select: { kode: true } },
        penetapanPak: {
          orderBy: { tanggalPak: "desc" },
          take: 1,
          select: { nilaiPakLama: true, nilaiAkIntegrasi: true, tanggalPak: true },
        },
        skpTahunan: {
          where: { tahun },
          select: { predikatSkp: { select: { nama: true } } },
          take: 1,
        },
      },
      orderBy: { namaLengkap: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.pegawai.count({ where }),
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
    params.set("page", String(target));
    return `/pak/pegawai?${params.toString()}`;
  };

  return (
    <div>
      <div className="mb-6">
        <Link href="/pak" className="text-sm text-gray-500 hover:text-gray-800">
          ← Proyeksi PAK
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-1">
          Data PAK per Pegawai
        </h1>
        <p className="text-gray-500 mt-1">
          {total} pegawai · nilai PAK terakhir & predikat SKP {tahun}.
        </p>
      </div>

      <PakPegawaiFilterBar
        satkerOptions={satker.map((s) => ({ id: s.id, nama: s.name }))}
      />

      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-gray-500">
              <th className="px-4 py-2.5 font-medium">Pegawai</th>
              <th className="px-4 py-2.5 font-medium">Jenjang</th>
              <th className="px-4 py-2.5 font-medium">Gol.</th>
              <th className="px-4 py-2.5 font-medium text-right">
                PAK Terakhir
              </th>
              <th className="px-4 py-2.5 font-medium">Predikat SKP {tahun}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-gray-400"
                >
                  Tidak ada pegawai yang cocok.
                </td>
              </tr>
            )}
            {rows.map((p) => {
              const pak = p.penetapanPak[0];
              const skp = p.skpTahunan[0];
              const nilai = pak ? pak.nilaiPakLama + pak.nilaiAkIntegrasi : null;
              return (
                <tr
                  key={p.id}
                  className="border-t border-gray-100 hover:bg-gray-50"
                >
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/pak/pegawai/${p.id}`}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      {p.namaLengkap}
                    </Link>
                    <div className="text-xs text-gray-400">{p.nip}</div>
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">
                    {p.jenjangJabatan?.nama ?? "-"}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">
                    {p.golonganRef?.kode ?? p.golongan ?? "-"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-gray-700">
                    {nilai != null ? (
                      nilai.toFixed(2)
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {skp ? (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                        {skp.predikatSkp.nama}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">Belum ada</span>
                    )}
                  </td>
                </tr>
              );
            })}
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
