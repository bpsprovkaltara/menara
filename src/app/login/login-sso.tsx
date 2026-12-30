"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import { enterStep } from "@/presentation/components/landing/enter";
import { listenForSso, openSsoTab } from "@/presentation/lib/sso-handshake";
import { SSO_ERROR_MESSAGES } from "@/shared/config/accounts-sso";

const STATUS_TEXT = {
  idle: "",
  waiting: "Selesaikan proses masuk di tab baru. Tekan tombol lagi bila tab itu tertutup.",
  success: "Berhasil masuk. Membuka Menara…",
};

/** Halaman masuk saat SSO aktif: satu tombol utama yang membuka Accounts di tab penuh baru. */
export function LoginSso({ notice, next }: { notice?: string; next: string | null }) {
  const [error, setError] = useState(notice);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>("idle");
  const requestId = useRef<string | null>(null);

  useEffect(
    () =>
      listenForSso({
        isMine: (id) => id === requestId.current,
        success: () => {
          setError(undefined);
          setStatus("success");
          window.location.replace(next ?? "/");
        },
        error: (code) => {
          setStatus("idle");
          setError(SSO_ERROR_MESSAGES[code]);
        },
      }),
    [next],
  );

  function mulaiSso() {
    setError(undefined);
    const rid = openSsoTab(next);
    if (rid) {
      requestId.current = rid;
      setStatus("waiting");
    }
  }

  return (
    <div className="mt-9 flex flex-col">
      {error && (
        <Alert
          variant="danger"
          className="mb-6 animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out"
        >
          <AlertDescription className="text-base leading-snug text-ink">{error}</AlertDescription>
        </Alert>
      )}

      <Button
        type="button"
        onClick={mulaiSso}
        style={enterStep(1)}
        className="enter h-12 w-full bg-russet text-base font-semibold text-white hover:bg-terracotta"
      >
        Masuk dengan SSO BPS Kaltara
      </Button>

      <Link
        href={`/login?${new URLSearchParams({ local: "1", ...(next && { next }) })}`}
        style={enterStep(2)}
        className="enter mt-4 self-center text-sm text-ink-soft underline underline-offset-4 hover:text-ink"
      >
        Akses admin darurat
      </Link>

      <p role="status" aria-live="polite" className="mt-4 mb-0 min-h-6 text-sm leading-relaxed text-ink-soft">
        {STATUS_TEXT[status]}
      </p>
    </div>
  );
}
