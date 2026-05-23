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
}: UseApiSubmitOptions<TInput, TOutput>) {
  const router = useRouter();
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (input: TInput) => {
      setStatus("loading");
      setError(null);
      try {
        const target = typeof url === "function" ? url(input) : url;
        const res = await fetch(target, {
          method,
          headers:
            method === "DELETE"
              ? undefined
              : { "Content-Type": "application/json" },
          body: method === "DELETE" ? undefined : JSON.stringify(input),
        });
        const json = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          data?: TOutput;
          error?: string;
          details?: Array<{ message?: string; path?: string[] }>;
        };
        if (!res.ok || json.success === false) {
          const pesanZod = json.details?.[0]?.message;
          const pesan = json.error ?? pesanZod ?? `Gagal (${res.status})`;
          throw new Error(pesan);
        }
        setStatus("success");
        await onSuccess?.(json.data as TOutput, input);
        if (refresh) router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Terjadi kesalahan");
        setStatus("error");
      }
    },
    [url, method, onSuccess, refresh, router]
  );

  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
  }, []);

  return { submit, status, error, reset };
}
