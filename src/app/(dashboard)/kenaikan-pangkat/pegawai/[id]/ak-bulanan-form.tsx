"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FormField } from "@/presentation/components/forms/FormField";
import { NumberInput, SelectInput, Checkbox } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import type { SubmitStatus } from "@/presentation/components/forms/StatusBanner";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { NAMA_BULAN } from "@/shared/utils/pak";

interface Props {
  pegawaiId: string;
  tahun: number;
  predikatOptions: { id: string; nama: string }[];
  onCompleted?: () => void;
  onCancel?: () => void;
}

/**
 * Input capaian AK satu bulan (predikat SKP atau AK manual). Opsi "terapkan ke
 * semua bulan" mengirim 12 upsert sekaligus (proyeksi cepat → data bulanan).
 */
export function AkBulananForm({
  pegawaiId,
  tahun,
  predikatOptions,
  onCompleted,
  onCancel,
}: Props) {
  const router = useRouter();
  const [bulan, setBulan] = useState(1);
  const [predikatSkpId, setPredikatSkpId] = useState("");
  const [akManual, setAkManual] = useState("");
  const [semuaBulan, setSemuaBulan] = useState(false);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  // Per-group inline error for the SKP / AK-manual mutual-exclusive rule.
  const [groupError, setGroupError] = useState<string | null>(null);

  function validateGroup() {
    if (!predikatSkpId && akManual === "") {
      setGroupError(
        "Wajib isi salah satu: pilih Predikat SKP dari daftar atau masukkan nilai AK Manual."
      );
      return false;
    }
    setGroupError(null);
    return true;
  }

  async function upsertSatu(b: number): Promise<void> {
    const res = await fetch("/api/v1/ak-bulanan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pegawaiId,
        tahun,
        bulan: b,
        predikatSkpId: predikatSkpId || null,
        akManual: akManual === "" ? null : Number(akManual),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      details?: Array<{ message?: string }>;
    };
    if (!res.ok || json.success === false) {
      throw new Error(
        json.error ?? json.details?.[0]?.message ?? `Gagal (${res.status})`
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateGroup()) return;
    setStatus("loading");
    setError(null);
    try {
      const target = semuaBulan
        ? Array.from({ length: 12 }, (_, i) => i + 1)
        : [bulan];
      for (const b of target) await upsertSatu(b);
      setStatus("success");
      setGroupError(null);
      setPredikatSkpId("");
      setAkManual("");
      setSemuaBulan(false);
      router.refresh();
      onCompleted?.();
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Network / server errors and success shown in banner; role="alert" is
          already set inside the Alert component from the design system. */}
      <StatusBanner
        status={status}
        error={error}
        successMessage="Capaian AK tersimpan."
      />

      <section className="space-y-4">
        <FormField label="Bulan" required>
          <SelectInput
            value={String(bulan)}
            onChange={(e) => setBulan(Number(e.target.value))}
            disabled={semuaBulan}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((b) => (
              <option key={b} value={b}>
                {NAMA_BULAN[b]}
              </option>
            ))}
          </SelectInput>
        </FormField>

        {/* ── Capaian AK group: exactly one of predikat or manual is required ── */}
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">
            Capaian AK{" "}
            <span className="text-destructive" aria-hidden="true">
              *
            </span>
          </p>
          <div className="space-y-3">
            <FormField label="Predikat SKP">
              <SelectInput
                value={predikatSkpId}
                onChange={(e) => {
                  setPredikatSkpId(e.target.value);
                  if (e.target.value) setGroupError(null);
                }}
                onBlur={validateGroup}
              >
                <option value="">— pilih predikat —</option>
                {predikatOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField label="AK Manual">
              <NumberInput
                step="0.001"
                min={0}
                value={akManual}
                onChange={(e) => {
                  setAkManual(e.target.value);
                  if (e.target.value) setGroupError(null);
                }}
                onBlur={validateGroup}
                placeholder="mis. 1.25"
              />
            </FormField>
          </div>
          {/* Persistent helper — always visible, replaced by error when invalid */}
          {!groupError && (
            <p className="text-xs text-muted-foreground">
              Isi salah satu: Predikat SKP atau AK Manual. AK Manual menggantikan
              predikat jika keduanya diisi.
            </p>
          )}
          {groupError && (
            <p role="alert" className="text-xs text-destructive">
              {groupError}
            </p>
          )}
        </div>

        <Checkbox
          checked={semuaBulan}
          onChange={(e) => setSemuaBulan(e.target.checked)}
          label="Terapkan asumsi ini ke semua bulan (1–12)"
        />
      </section>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Batal
          </Button>
        ) : null}
        <SubmitButton isSubmitting={status === "loading"}>
          {semuaBulan ? "Simpan ke 12 Bulan" : "Simpan Bulan Ini"}
        </SubmitButton>
      </div>
    </form>
  );
}

/** Drawer kanan untuk halaman detail. */
export function AkBulananSheet(props: {
  pegawaiId: string;
  tahun: number;
  predikatOptions: { id: string; nama: string }[];
}) {
  return (
    <FormSheet
      title="Input Capaian AK Bulanan"
      description="Isi predikat SKP atau AK manual per bulan (upsert)."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Input AK Bulan
        </Button>
      }
    >
      {(close) => <AkBulananForm {...props} onCompleted={close} onCancel={close} />}
    </FormSheet>
  );
}
