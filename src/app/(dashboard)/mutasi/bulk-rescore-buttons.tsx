"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCw } from "lucide-react";

interface RescoreResult {
  periode: string;
  diproses: number;
  gagal: { pegawaiId: string; pesan: string }[];
}

function useBulkRescore(endpoint: string, periode: string) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "err">(
    "idle"
  );
  const [pesan, setPesan] = useState<string | null>(null);

  const run = async () => {
    if (
      !confirm(
        `Skor ulang seluruh pegawai aktif untuk periode "${periode}"? Akan menimpa hasil sebelumnya.`
      )
    )
      return;
    setStatus("loading");
    setPesan(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periode }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: RescoreResult;
        error?: string;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error ?? `Gagal (${res.status})`);
      }
      setStatus("ok");
      setPesan(
        `${json.data.diproses} pegawai diproses · ${json.data.gagal.length} gagal`
      );
      router.refresh();
    } catch (e) {
      setStatus("err");
      setPesan(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  };

  return { run, status, pesan };
}

export function BulkRescoreButtons({ periode }: { periode: string }) {
  const mutasi = useBulkRescore(
    "/api/v1/penilaian-mutasi/rescore-batch",
    periode
  );
  const tb = useBulkRescore(
    "/api/v1/penilaian-tugas-belajar/rescore-batch",
    periode
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={mutasi.run}
        disabled={mutasi.status === "loading"}
        className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
      >
        {mutasi.status === "loading" ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <RotateCw className="w-4 h-4" />
        )}
        Skor ulang Mutasi
      </button>
      <button
        type="button"
        onClick={tb.run}
        disabled={tb.status === "loading"}
        className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
      >
        {tb.status === "loading" ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <RotateCw className="w-4 h-4" />
        )}
        Skor ulang TBIB
      </button>
      {(mutasi.pesan || tb.pesan) && (
        <div className="text-xs text-gray-600">
          {mutasi.pesan && (
            <span
              className={
                mutasi.status === "err" ? "text-red-600" : "text-emerald-700"
              }
            >
              Mutasi: {mutasi.pesan}
            </span>
          )}
          {mutasi.pesan && tb.pesan && <span className="mx-1.5">·</span>}
          {tb.pesan && (
            <span
              className={
                tb.status === "err" ? "text-red-600" : "text-emerald-700"
              }
            >
              TBIB: {tb.pesan}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
