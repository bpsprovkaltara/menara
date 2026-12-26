"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError("Email atau password salah");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-sm font-medium text-content-secondary">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="admin@menara.dev"
          className="h-11 bg-surface-canvas"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password" className="text-sm font-medium text-content-secondary">
          Password
        </Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="h-11 bg-surface-canvas"
        />
      </div>

      {error && (
        <Alert variant="danger" className="animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" loading={loading} className="w-full h-11 text-sm font-semibold">
        Masuk ke Sistem
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex">
      {/* Panel kiri — branding */}
      <div className="hidden lg:flex lg:w-[52%] relative flex-col justify-between p-12 overflow-hidden login-brand-panel">
        {/* Animated gradient mesh */}
        <div className="login-mesh login-mesh-1" />
        <div className="login-mesh login-mesh-2" />
        <div className="login-mesh login-mesh-3" />
        {/* Noise texture overlay */}
        <div className="absolute inset-0 login-noise-overlay" />

        {/* Logo */}
        <div className="relative z-10 flex items-center justify-center gap-3 login-enter login-enter-1">
          <Image src="/logos/menara_lg.svg" alt="Menara" width={107} height={36} unoptimized />
        </div>

        {/* Headline */}
        <div className="relative z-10 space-y-6 text-center">
          <div className="space-y-3 login-enter login-enter-2">
            <h1 className="font-display text-5xl xl:text-6xl font-semibold text-content-primary leading-[1.05] tracking-tight">
              <span className="text-amber-500">Manajemen Terencana</span>{" "}
              Kaltara
            </h1>
          </div>

          {/* Stats row */}
          <div className="flex justify-center gap-8 pt-2 login-enter login-enter-3">
            {[
              { label: "Pegawai", value: "Database" },
              { label: "Jabatan", value: "Formasi" },
              { label: "Basis Regulasi", value: "Perban" },
            ].map((stat) => (
              <div key={stat.label} className="border-l border-border-subtle pl-4 first:border-0 first:pl-0">
                <div className="text-content-primary font-semibold text-xl">{stat.value}</div>
                <div className="text-content-tertiary text-xs mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 text-content-tertiary text-xs text-center login-enter login-enter-3">
          © {new Date().getFullYear()} BPS Provinsi Kalimantan Utara
        </div>
      </div>

      {/* Panel kanan — form */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-surface-canvas relative overflow-hidden">
        {/* Subtle ambient glow behind the card */}
        <div className="login-form-glow" aria-hidden />

        <div className="w-full max-w-[400px] space-y-8 relative login-enter login-enter-1">
          {/* Mobile logo */}
          <div className="lg:hidden flex flex-col items-center gap-1">
            <Image src="/logos/menara_lg_new.svg" alt="Menara" width={119} height={40} unoptimized />
            <p className="text-content-tertiary text-sm">BPS Kalimantan Utara</p>
          </div>

          {/* Form header */}
          <div className="space-y-1">
            <h2 className="text-3xl font-semibold text-content-primary tracking-tight">Login</h2>
          </div>

          <Suspense
            fallback={<div className="h-48 animate-pulse rounded-lg bg-muted" />}
          >
            <LoginForm />
          </Suspense>

          <p className="text-center text-xs text-content-tertiary">
            Butuh bantuan? Hubungi administrator sistem.
          </p>
        </div>
      </div>
    </div>
  );
}
