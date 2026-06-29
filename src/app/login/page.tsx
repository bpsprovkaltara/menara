"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Button,
  Input,
  Label,
  Alert,
  AlertDescription,
} from "@bpsprovkaltara/design-system";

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
        <Alert variant="danger">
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
          <div className="w-9 h-9 rounded-xl bg-navy-100 ring-1 ring-navy-200 flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-navy-700">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <span className="text-content-secondary font-semibold text-sm tracking-wide">BPS Kalimantan Utara</span>
        </div>

        {/* Headline */}
        <div className="relative z-10 space-y-6 text-center">
          <div className="space-y-3 login-enter login-enter-2">
            <h1 className="font-display text-5xl xl:text-6xl font-semibold text-content-primary leading-[1.05] tracking-tight">
              Menara
            </h1>
            <p className="text-content-tertiary text-sm font-medium tracking-widest uppercase">
              Manajemen Terencana Kaltara
            </p>
            <p className="text-content-secondary text-base leading-relaxed pt-1">
              Sistem manajemen kepegawaian terintegrasi untuk BPS Provinsi Kalimantan Utara.
            </p>
          </div>

          {/* Stats row */}
          <div className="flex justify-center gap-8 pt-2 login-enter login-enter-3">
            {[
              { label: "Modul Aktif", value: "5" },
              { label: "Jabatan Fungsional", value: "ABK" },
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
          <div className="lg:hidden text-center space-y-1">
            <h1 className="font-display text-3xl font-semibold text-content-primary">Menara</h1>
            <p className="text-content-tertiary text-sm">BPS Kalimantan Utara</p>
          </div>

          {/* Form header */}
          <div className="space-y-1">
            <h2 className="font-display text-3xl font-semibold text-content-primary tracking-tight">Selamat datang</h2>
            <p className="text-content-tertiary text-sm">Masuk menggunakan akun portal Anda</p>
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
