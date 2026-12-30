import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { fraunces } from "@/app/landing-font";
import { auth } from "@/infrastructure/auth";
import { parseSsoError, sanitizeRequestId } from "@/shared/config/accounts-sso";
import { refreshSessionUser } from "@/shared/lib/authz";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";
import { SsoCompleteClient } from "./sso-complete-client";

/** Akhir login di tab baru: memeriksa sesi di server, mengabari tab `/login`, lalu menutup diri. */
export default async function SsoCompletePage({
  searchParams,
}: {
  searchParams?: Promise<{ rid?: string; next?: string; error?: string }>;
}) {
  const { rid, next, error } = (await searchParams) ?? {};
  const requestId = sanitizeRequestId(rid);
  const safeNext = sanitizeInternalPath(next);
  const errorCode = error ? (parseSsoError(error) ?? "sso_denied") : null;
  const target = errorCode
    ? `/login?${new URLSearchParams({ sso_error: errorCode, ...(safeNext && { next: safeNext }) })}`
    : (safeNext ?? "/");

  if (!errorCode) {
    const session = await auth();
    const valid = session ? await refreshSessionUser(session) : null;
    // Tanpa sesi layak di DB, alamat ini dibuka langsung atau palsu: jangan kabarkan ok:true ke tab lain.
    if (!valid) redirect(safeNext ?? "/login");
  }
  if (!requestId) redirect(target);

  return (
    <div className={`landing ${fraunces.variable} login flex min-h-dvh flex-col px-5 sm:px-10`}>
      <header className="flex h-24 items-center">
        <Link href="/" aria-label="Menara, ke halaman depan">
          <Image src="/logos/menara_lg.svg" alt="" width={107} height={36} className="h-9 w-auto" />
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10">
        <SsoCompleteClient requestId={requestId} target={target} error={errorCode} />
      </main>
    </div>
  );
}
