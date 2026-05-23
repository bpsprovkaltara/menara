"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  JENIS_JABATAN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
} from "@/shared/constants";

interface SatkerOption {
  id: string;
  nama: string;
}

const selectClass =
  "border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

export function PegawaiFilterBar({
  satkerOptions,
}: {
  satkerOptions: SatkerOption[];
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [search, setSearch] = useState(sp.get("search") ?? "");

  function navigate(patch: Record<string, string>) {
    const params = new URLSearchParams(sp.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    router.push(`/pegawai?${params.toString()}`);
  }

  const hasFilter =
    !!sp.get("search") ||
    !!sp.get("unitKerjaId") ||
    !!sp.get("jenisJabatan") ||
    !!sp.get("statusKepegawaian");

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search });
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama / NIP / jabatan..."
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </form>

      <select
        className={selectClass}
        value={sp.get("unitKerjaId") ?? ""}
        onChange={(e) => navigate({ unitKerjaId: e.target.value })}
      >
        <option value="">Semua Satker</option>
        {satkerOptions.map((s) => (
          <option key={s.id} value={s.id}>
            {s.nama}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={sp.get("jenisJabatan") ?? ""}
        onChange={(e) => navigate({ jenisJabatan: e.target.value })}
      >
        <option value="">Semua Jenis Jabatan</option>
        {Object.entries(JENIS_JABATAN_LABELS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={sp.get("statusKepegawaian") ?? ""}
        onChange={(e) => navigate({ statusKepegawaian: e.target.value })}
      >
        <option value="">Semua Status</option>
        {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>

      {hasFilter && (
        <button
          type="button"
          onClick={() => router.push("/pegawai")}
          className="text-sm text-gray-500 hover:text-gray-800 underline"
        >
          Reset
        </button>
      )}
    </div>
  );
}
