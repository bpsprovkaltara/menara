"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@bpsprovkaltara/design-system";
import { FormField } from "@/components/forms/FormField";
import { NumberInput, SelectInput, Checkbox } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import type { SubmitStatus } from "@/components/forms/StatusBanner";
import { FormDialog } from "@/components/ui/form-dialog";
import { NAMA_BULAN } from "@/shared/utils/pak";

interface Props {
  pegawaiId: string;
  tahun: number;
  predikatOptions: { id: string; nama: string }[];
  onCompleted?: () => void;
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
}: Props) {
  const router = useRouter();
  const [bulan, setBulan] = useState(1);
  const [predikatSkpId, setPredikatSkpId] = useState("");
  const [akManual, setAkManual] = useState("");
  const [semuaBulan, setSemuaBulan] = useState(false);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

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
    if (!predikatSkpId && akManual === "") {
      setStatus("error");
      setError("Isi salah satu: predikat SKP atau AK manual.");
      return;
    }
    setStatus("loading");
    setError(null);
    try {
      const target = semuaBulan
        ? Array.from({ length: 12 }, (_, i) => i + 1)
        : [bulan];
      for (const b of target) await upsertSatu(b);
      setStatus("success");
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
    <form onSubmit={handleSubmit} className="space-y-3">
      <StatusBanner
        status={status}
        error={error}
        successMessage="Capaian AK tersimpan."
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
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
        <FormField label="Predikat SKP">
          <SelectInput
            value={predikatSkpId}
            onChange={(e) => setPredikatSkpId(e.target.value)}
          >
            <option value="">— pilih predikat —</option>
            {predikatOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>
        <FormField label="AK Manual (opsional)">
          <NumberInput
            step="0.001"
            min={0}
            value={akManual}
            onChange={(e) => setAkManual(e.target.value)}
            placeholder="mis. 1.25"
          />
        </FormField>
      </div>

      <p className="text-xs text-muted-foreground">
        AK manual mengalahkan predikat SKP. Predikat SKP dihitung otomatis
        (koefisien jenjang ÷ 12 × pengali).
      </p>

      <Checkbox
        checked={semuaBulan}
        onChange={(e) => setSemuaBulan(e.target.checked)}
        label="Terapkan asumsi ini ke semua bulan (1–12)"
      />

      <SubmitButton isSubmitting={status === "loading"}>
        {semuaBulan ? "Simpan ke 12 Bulan" : "Simpan Bulan Ini"}
      </SubmitButton>
    </form>
  );
}

/** Modal-triggered variant for detail pages. */
export function AkBulananDialog(props: {
  pegawaiId: string;
  tahun: number;
  predikatOptions: { id: string; nama: string }[];
}) {
  return (
    <FormDialog
      title="Input Capaian AK Bulanan"
      description="Isi predikat SKP atau AK manual per bulan (upsert)."
      trigger={
        <Button size="sm" variant="outline" iconLeft={<Plus className="h-4 w-4" />}>
          Input AK Bulan
        </Button>
      }
    >
      {(close) => <AkBulananForm {...props} onCompleted={close} />}
    </FormDialog>
  );
}
