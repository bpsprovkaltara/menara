import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { enterStep } from "@/presentation/components/landing/enter";
import { redirect } from "next/navigation";
import { LoginRiver } from "@/presentation/components/landing/login-river";
import {
  isAccountsSsoEnabled,
  parseSsoError,
  SSO_ERROR_MESSAGES,
  SSO_NO_ACCESS_MESSAGE,
} from "@/shared/config/accounts-sso";
import { roleHomePath } from "@/shared/lib/roles";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";
import { fraunces } from "../landing-font";
import { LoginForm } from "./login-form";
import { LoginSso } from "./login-sso";

/** Login seirama dengan halaman depan: warna `landing.css`, logo di sudut yang sama, dan sungai senjanya. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ sso_error?: string; next?: string; callbackUrl?: string; local?: string }>;
}) {
  const { sso_error: ssoError = "", next, callbackUrl, local } = (await searchParams) ?? {};
  const safeNext = sanitizeInternalPath(next ?? callbackUrl);
  const ssoEnabled = isAccountsSsoEnabled();

  let inactive = false;
  if (ssoEnabled) {
    // Impor tunda agar mode SSO mati dan tes tanpa DB tidak menyentuh Prisma.
    const [{ auth }, { refreshSessionUser }] = await Promise.all([
      import("@/infrastructure/auth"),
      import("@/shared/lib/authz"),
    ]);
    const session = await auth();
    if (session) {
      const valid = await refreshSessionUser(session);
      if (valid) redirect(safeNext ?? roleHomePath(valid.user.role));
      inactive = true;
    }
  }

  const parsedError = parseSsoError(ssoError);
  const ssoNotice = ssoEnabled && parsedError ? SSO_ERROR_MESSAGES[parsedError] : undefined;
  const notice = inactive ? SSO_NO_ACCESS_MESSAGE : ssoNotice;
  const showLocalForm = !ssoEnabled || local === "1";

  return (
    <div className={`landing ${fraunces.variable} login grid min-h-dvh lg:grid-cols-[clamp(28rem,44vw,40rem)_minmax(0,1fr)]`}>
      <div className="flex flex-col px-5 sm:px-10">
        <header className="enter-fade flex h-24 items-center">
          <Link href="/" aria-label="Menara, ke halaman depan">
            <Image src="/logos/menara_lg.svg" alt="" width={107} height={36} className="h-9 w-auto" />
          </Link>
        </header>

        <main className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10 lg:mx-0">
          {/* Judul lalu formulir naik bergiliran (CSS `.enter`), sehingga pindah dari halaman depan terasa bersambung. */}
          <h1 className="enter text-[clamp(2.5rem,3.6vw,3.25rem)] leading-[1.04]" style={enterStep(0)}>
            Masuk ke Menara
          </h1>

          {showLocalForm ? (
            <div className="enter" style={enterStep(1)}>
              <Suspense fallback={<div className="mt-9 h-60 animate-pulse rounded-lg bg-muted" />}>
                <LoginForm notice={notice} />
              </Suspense>
            </div>
          ) : (
            <LoginSso notice={notice} next={safeNext} />
          )}

          <p className="enter-fade mt-8 mb-0 text-sm text-ink-soft">Butuh bantuan? Hubungi administrator sistem.</p>
        </main>
      </div>

      <aside className="on-dusk flex flex-col bg-espresso text-white">
        <div className="relative min-h-44 flex-1 overflow-clip">
          {/* Di bawah lg wadah adegan lebih tinggi dari pitanya supaya sungainya tetap memenuhi lebar. */}
          <div className="absolute inset-x-0 top-1/2 h-[max(100%,60vw)] -translate-y-1/2 lg:h-full">
            <LoginRiver />
          </div>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-espresso to-transparent lg:h-32" />
        </div>
        <div className="enter px-5 pt-6 pb-10 sm:px-10 lg:pt-4 lg:pb-12" style={enterStep(2)}>
          <p className="m-0 hidden max-w-[18ch] font-(family-name:--font-headline) text-[clamp(2.25rem,3.9vw,4rem)] leading-[1.04] font-[360] tracking-[-0.03em] lg:block">
            Rencanakan orangnya sebelum kursinya kosong.
          </p>
          <p className="m-0 text-sm text-glow lg:mt-7">
            Menara, Manajemen Terencana Kaltara
            <span className="mt-1 block">&copy; 2026 BPS Provinsi Kalimantan Utara</span>
          </p>
        </div>
      </aside>
    </div>
  );
}
