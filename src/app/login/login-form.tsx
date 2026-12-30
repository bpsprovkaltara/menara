"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { sanitizeInternalPath } from "@/shared/validations/internal-path.validation";

const field = "h-12 border-ink-soft/60 bg-white px-4 text-base text-ink placeholder:text-ink-soft hover:border-ink";

export function LoginForm({ notice }: { notice?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // `next` datang dari alur SSO, `callbackUrl` dari proxy; keduanya hanya path internal.
  // Tanpa tujuan, pakai `/` agar diarahkan ke beranda sesuai peran aktif.
  const callbackUrl =
    sanitizeInternalPath(searchParams.get("next") ?? searchParams.get("callbackUrl")) ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const message = error ?? notice ?? null;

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
    <form onSubmit={handleSubmit} className="mt-9 space-y-5">
      <div>
        <Label htmlFor="email" className="mb-2 text-base text-ink">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="nama@bps.go.id"
          className={field}
        />
      </div>

      <div>
        <Label htmlFor="password" className="mb-2 text-base text-ink">
          Password
        </Label>
        <div className="relative">
          <Input
            id="password"
            type={shown ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className={`${field} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? "Sembunyikan password" : "Tampilkan password"}
            className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-ink-soft hover:text-ink"
          >
            {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </div>

      {message && (
        <Alert variant="danger" className="animate-in fade-in-0 slide-in-from-top-1 duration-200 ease-out">
          <AlertDescription className="text-base leading-snug text-ink">{message}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        loading={loading}
        className="h-12 w-full bg-russet text-base font-semibold text-white hover:bg-terracotta"
      >
        Masuk
      </Button>
    </form>
  );
}
