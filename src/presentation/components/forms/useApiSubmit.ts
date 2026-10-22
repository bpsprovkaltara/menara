"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { SubmitStatus } from "./StatusBanner";

interface UseApiSubmitOptions<TInput, TOutput> {
  /** URL endpoint, atau fungsi yang menghitung URL dari input. */
  url: string | ((input: TInput) => string);
  method?: "POST" | "PATCH" | "PUT" | "DELETE";
  /** Dipanggil setelah respons sukses, sebelum optional `router.refresh`. */
  onSuccess?: (data: TOutput, input: TInput) => void | Promise<void>;
  /** Bila true, panggil `router.refresh()` setelah sukses. */
  refresh?: boolean;
  /**
   * Kirim JSON body pada DELETE. Default false — pemanggil DELETE yang ada
   * semuanya tanpa body. Endpoint yang butuh body di DELETE (mis. keluarkan
   * anggota tim: `{tanggalEfektif}`) mengaktifkan ini eksplisit.
   */
  sendBodyOnDelete?: boolean;
}

/**
 * Pola submit form yang seragam: lakukan `fetch()` ke API JSON, ekstrak pesan
 * error dari respons `{ error, details }` agar tampil ramah di `StatusBanner`,
 * dan opsional segarkan data server-component.
 */
export function useApiSubmit<TInput, TOutput = unknown>({
  url,
  method = "POST",
  onSuccess,
  refresh = false,
  sendBodyOnDelete = false,
}: UseApiSubmitOptions<TInput, TOutput>) {
  const router = useRouter();
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (input: TInput): Promise<boolean> => {
      setStatus("loading");
      setError(null);
      try {
        const target = typeof url === "function" ? url(input) : url;
        const withBody = method !== "DELETE" || sendBodyOnDelete;
        // FormData (unggahan berkas): peramban yang menetapkan boundary multipart.
        const multipart = input instanceof FormData;
        const res = await fetch(target, {
          method,
          headers: withBody && !multipart
            ? { "Content-Type": "application/json" }
            : undefined,
          body: withBody ? (multipart ? input : JSON.stringify(input)) : undefined,
        });
        const json = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          data?: TOutput;
          error?: string;
          details?: Array<{ message?: string; path?: string[] }>;
        };
        if (!res.ok || json.success === false) {
          // Detail validasi per-field (Zod) lebih informatif daripada pesan
          // generik seperti "Validation failed" — dahulukan bila ada.
          const detail = json.details?.[0];
          const pesanZod =
            detail?.message &&
            (detail.path?.length
              ? `${detail.path.join(".")}: ${detail.message}`
              : detail.message);
          const pesan = pesanZod ?? json.error ?? `Gagal (${res.status})`;
          throw new Error(pesan);
        }
        setStatus("success");
        await onSuccess?.(json.data as TOutput, input);
        if (refresh) router.refresh();
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Terjadi kesalahan");
        setStatus("error");
        return false;
      }
    },
    [url, method, onSuccess, refresh, router, sendBodyOnDelete]
  );

  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
  }, []);

  return { submit, status, error, reset };
}
