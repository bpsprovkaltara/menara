"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil } from "lucide-react";
import { Button, StatusBadge } from "@bpsprovkaltara/design-system";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import type { SubmitStatus } from "@/components/forms/StatusBanner";
import { FormDialog } from "@/components/ui/form-dialog";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

// ─── Status label + color mappings (blueprint §17) ───────────────────────────

export type VariantKey =
  | "default"
  | "secondary"
  | "outline"
  | "destructive"
  | "approved"
  | "pending"
  | "draft"
  | "revised";

export function statusUsulanVariant(status: string): VariantKey {
  switch (status) {
    case "DRAFT": return "draft";
    case "SIAP_VERIFIKASI": return "pending";
    case "SIAP_USUL": return "secondary";
    case "DIUSULKAN": return "approved";
    case "DITOLAK": return "destructive";
    default: return "outline";
  }
}

export function statusUsulanLabel(status: string): string {
  switch (status) {
    case "DRAFT": return "Draft";
    case "SIAP_VERIFIKASI": return "Siap Verifikasi";
    case "SIAP_USUL": return "Siap Usul";
    case "DIUSULKAN": return "Diusulkan";
    case "DITOLAK": return "Ditolak";
    default: return status;
  }
}

export function statusDokumenVariant(status: string): VariantKey {
  return status === "LENGKAP" ? "approved" : "pending";
}

export function statusUjiKompetensiVariant(status: string): VariantKey {
  switch (status) {
    case "TIDAK_PERLU": return "outline";
    case "PERLU": return "secondary"; // purple-ish
    case "LULUS": return "approved";
    default: return "outline";
  }
}

// ─── Buat Usulan Dialog ───────────────────────────────────────────────────────

interface PeriodeOption { id: string; nama: string; }
interface GolonganOption { id: string; kode: string; }

function BuatUsulanForm({
  pegawaiId,
  periodeOptions,
  golonganOptions,
  onClose,
}: {
  pegawaiId: string;
  periodeOptions: PeriodeOption[];
  golonganOptions: GolonganOption[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [periodeId, setPeriodeId] = useState("");
  const [golonganAwalId, setGolonganAwalId] = useState("");
  const [golonganTujuanId, setGolonganTujuanId] = useState("");
  const [statusDokumen, setStatusDokumen] = useState("BELUM_LENGKAP");
  const [statusUjiKompetensi, setStatusUjiKompetensi] = useState("TIDAK_PERLU");
  const [catatanVerifikator, setCatatanVerifikator] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);
    const body: Record<string, unknown> = { pegawaiId };
    if (periodeId) body.periodeId = periodeId;
    if (golonganAwalId) body.golonganAwalId = golonganAwalId;
    if (golonganTujuanId) body.golonganTujuanId = golonganTujuanId;
    body.statusDokumen = statusDokumen;
    body.statusUjiKompetensi = statusUjiKompetensi;
    if (catatanVerifikator) body.catatanVerifikator = catatanVerifikator;

    const res = await fetch("/api/v1/usulan-kenaikan-pangkat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      details?: Array<{ message?: string }>;
    };
    if (!res.ok || json.success === false) {
      setStatus("error");
      setError(json.error ?? json.details?.[0]?.message ?? `Gagal (${res.status})`);
      return;
    }
    setStatus("success");
    router.refresh();
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 pt-2">
      <StatusBanner status={status} error={error} successMessage="Usulan berhasil dibuat." />
      <p className="text-xs text-muted-foreground">
        Data AK, golongan awal/tujuan, dan periode akan dihitung otomatis dari data pegawai.
        Anda dapat mengganti dengan memilih secara manual di bawah ini.
      </p>
      <FormField label="Periode Usulan">
        <SelectInput
          value={periodeId}
          onChange={(e) => setPeriodeId(e.target.value)}
        >
          <option value="">— Auto (dari proyeksi) —</option>
          {periodeOptions.map((p) => (
            <option key={p.id} value={p.id}>{p.nama}</option>
          ))}
        </SelectInput>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Golongan Awal">
          <SelectInput
            value={golonganAwalId}
            onChange={(e) => setGolonganAwalId(e.target.value)}
          >
            <option value="">— Auto —</option>
            {golonganOptions.map((g) => (
              <option key={g.id} value={g.id}>{g.kode}</option>
            ))}
          </SelectInput>
        </FormField>
        <FormField label="Golongan Tujuan">
          <SelectInput
            value={golonganTujuanId}
            onChange={(e) => setGolonganTujuanId(e.target.value)}
          >
            <option value="">— Auto —</option>
            {golonganOptions.map((g) => (
              <option key={g.id} value={g.id}>{g.kode}</option>
            ))}
          </SelectInput>
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Status Dokumen">
          <SelectInput
            value={statusDokumen}
            onChange={(e) => setStatusDokumen(e.target.value)}
          >
            <option value="BELUM_LENGKAP">Belum Lengkap</option>
            <option value="LENGKAP">Lengkap</option>
          </SelectInput>
        </FormField>
        <FormField label="Uji Kompetensi">
          <SelectInput
            value={statusUjiKompetensi}
            onChange={(e) => setStatusUjiKompetensi(e.target.value)}
          >
            <option value="TIDAK_PERLU">Tidak Perlu</option>
            <option value="PERLU">Perlu</option>
            <option value="LULUS">Lulus</option>
          </SelectInput>
        </FormField>
      </div>
      <FormField label="Catatan">
        <TextInput
          value={catatanVerifikator}
          onChange={(e) => setCatatanVerifikator(e.target.value)}
          placeholder="Opsional"
          maxLength={1000}
        />
      </FormField>
      <SubmitButton isSubmitting={status === "loading"}>Buat Usulan</SubmitButton>
    </form>
  );
}

export function BuatUsulanDialog({
  pegawaiId,
  periodeOptions,
  golonganOptions,
}: {
  pegawaiId: string;
  periodeOptions: PeriodeOption[];
  golonganOptions: GolonganOption[];
}) {
  return (
    <FormDialog
      trigger={
        <Button size="sm">
          <Plus className="mr-1 h-4 w-4" />
          Buat Usulan
        </Button>
      }
      title="Buat Usulan Kenaikan Pangkat"
    >
      {(close) => (
        <BuatUsulanForm
          pegawaiId={pegawaiId}
          periodeOptions={periodeOptions}
          golonganOptions={golonganOptions}
          onClose={close}
        />
      )}
    </FormDialog>
  );
}

// ─── Edit Usulan Dialog ───────────────────────────────────────────────────────

function EditUsulanForm({
  id,
  defaultValues,
  periodeOptions,
  golonganOptions,
  onClose,
}: {
  id: string;
  defaultValues: {
    periodeId: string | null;
    golonganAwalId: string | null;
    golonganTujuanId: string | null;
    akSaatUsul: number;
    statusAk: boolean;
    statusDokumen: string;
    statusUjiKompetensi: string;
    catatanVerifikator: string | null;
  };
  periodeOptions: PeriodeOption[];
  golonganOptions: GolonganOption[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [periodeId, setPeriodeId] = useState(defaultValues.periodeId ?? "");
  const [golonganAwalId, setGolonganAwalId] = useState(defaultValues.golonganAwalId ?? "");
  const [golonganTujuanId, setGolonganTujuanId] = useState(defaultValues.golonganTujuanId ?? "");
  const [akSaatUsul, setAkSaatUsul] = useState(String(defaultValues.akSaatUsul));
  const [statusAk, setStatusAk] = useState(defaultValues.statusAk ? "true" : "false");
  const [statusDokumen, setStatusDokumen] = useState(defaultValues.statusDokumen);
  const [statusUjiKompetensi, setStatusUjiKompetensi] = useState(defaultValues.statusUjiKompetensi);
  const [catatan, setCatatan] = useState(defaultValues.catatanVerifikator ?? "");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);
    const body: Record<string, unknown> = {
      periodeId: periodeId || null,
      golonganAwalId: golonganAwalId || null,
      golonganTujuanId: golonganTujuanId || null,
      akSaatUsul: Number(akSaatUsul),
      statusAk: statusAk === "true",
      statusDokumen,
      statusUjiKompetensi,
      catatanVerifikator: catatan || null,
    };
    const res = await fetch(`/api/v1/usulan-kenaikan-pangkat/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      details?: Array<{ message?: string }>;
    };
    if (!res.ok || json.success === false) {
      setStatus("error");
      setError(json.error ?? json.details?.[0]?.message ?? `Gagal (${res.status})`);
      return;
    }
    setStatus("success");
    router.refresh();
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 pt-2">
      <StatusBanner status={status} error={error} successMessage="Usulan diperbarui." />
      <FormField label="Periode Usulan">
        <SelectInput value={periodeId} onChange={(e) => setPeriodeId(e.target.value)}>
          <option value="">— Belum dipilih —</option>
          {periodeOptions.map((p) => (
            <option key={p.id} value={p.id}>{p.nama}</option>
          ))}
        </SelectInput>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Golongan Awal">
          <SelectInput value={golonganAwalId} onChange={(e) => setGolonganAwalId(e.target.value)}>
            <option value="">— Belum —</option>
            {golonganOptions.map((g) => (
              <option key={g.id} value={g.id}>{g.kode}</option>
            ))}
          </SelectInput>
        </FormField>
        <FormField label="Golongan Tujuan">
          <SelectInput value={golonganTujuanId} onChange={(e) => setGolonganTujuanId(e.target.value)}>
            <option value="">— Belum —</option>
            {golonganOptions.map((g) => (
              <option key={g.id} value={g.id}>{g.kode}</option>
            ))}
          </SelectInput>
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="AK Saat Usul">
          <TextInput
            type="number"
            step="0.0001"
            value={akSaatUsul}
            onChange={(e) => setAkSaatUsul(e.target.value)}
          />
        </FormField>
        <FormField label="Memenuhi AK">
          <SelectInput value={statusAk} onChange={(e) => setStatusAk(e.target.value)}>
            <option value="true">Memenuhi</option>
            <option value="false">Belum Memenuhi</option>
          </SelectInput>
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Status Dokumen">
          <SelectInput value={statusDokumen} onChange={(e) => setStatusDokumen(e.target.value)}>
            <option value="BELUM_LENGKAP">Belum Lengkap</option>
            <option value="LENGKAP">Lengkap</option>
          </SelectInput>
        </FormField>
        <FormField label="Uji Kompetensi">
          <SelectInput value={statusUjiKompetensi} onChange={(e) => setStatusUjiKompetensi(e.target.value)}>
            <option value="TIDAK_PERLU">Tidak Perlu</option>
            <option value="PERLU">Perlu</option>
            <option value="LULUS">Lulus</option>
          </SelectInput>
        </FormField>
      </div>
      <FormField label="Catatan Verifikator">
        <TextInput
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Opsional"
          maxLength={1000}
        />
      </FormField>
      <SubmitButton isSubmitting={status === "loading"}>Simpan Perubahan</SubmitButton>
    </form>
  );
}

export function EditUsulanDialog({
  id,
  defaultValues,
  periodeOptions,
  golonganOptions,
}: {
  id: string;
  defaultValues: {
    periodeId: string | null;
    golonganAwalId: string | null;
    golonganTujuanId: string | null;
    akSaatUsul: number;
    statusAk: boolean;
    statusDokumen: string;
    statusUjiKompetensi: string;
    catatanVerifikator: string | null;
  };
  periodeOptions: PeriodeOption[];
  golonganOptions: GolonganOption[];
}) {
  return (
    <FormDialog
      trigger={
        <Button variant="link" size="sm" className="h-auto p-0">
          <Pencil className="mr-1 h-3 w-3" />
          Edit
        </Button>
      }
      title="Edit Usulan Kenaikan Pangkat"
    >
      {(close) => (
        <EditUsulanForm
          id={id}
          defaultValues={defaultValues}
          periodeOptions={periodeOptions}
          golonganOptions={golonganOptions}
          onClose={close}
        />
      )}
    </FormDialog>
  );
}

// ─── Ubah Status Dialog ───────────────────────────────────────────────────────

const STATUS_TRANSITIONS: Record<string, Array<{ value: string; label: string }>> = {
  DRAFT: [
    { value: "SIAP_VERIFIKASI", label: "Siap Verifikasi" },
    { value: "DITOLAK", label: "Tolak" },
  ],
  SIAP_VERIFIKASI: [
    { value: "SIAP_USUL", label: "Siap Usul" },
    { value: "DRAFT", label: "Kembalikan ke Draft" },
    { value: "DITOLAK", label: "Tolak" },
  ],
  SIAP_USUL: [
    { value: "DIUSULKAN", label: "Usulkan" },
    { value: "SIAP_VERIFIKASI", label: "Kembalikan ke Verifikasi" },
  ],
  DIUSULKAN: [
    { value: "DITOLAK", label: "Tolak" },
  ],
  DITOLAK: [
    { value: "DRAFT", label: "Reset ke Draft" },
  ],
};

function UbahStatusForm({
  id,
  currentStatus,
  onClose,
}: {
  id: string;
  currentStatus: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const transitions = STATUS_TRANSITIONS[currentStatus] ?? [];
  const [statusUsulan, setStatusUsulan] = useState(transitions[0]?.value ?? "");
  const [catatan, setCatatan] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);
    const res = await fetch(`/api/v1/usulan-kenaikan-pangkat/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        statusUsulan,
        catatanVerifikator: catatan || null,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      details?: Array<{ message?: string }>;
    };
    if (!res.ok || json.success === false) {
      setStatus("error");
      setError(json.error ?? json.details?.[0]?.message ?? `Gagal (${res.status})`);
      return;
    }
    setStatus("success");
    router.refresh();
    onClose();
  }

  if (transitions.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">Tidak ada transisi yang tersedia.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 pt-2">
      <StatusBanner status={status} error={error} successMessage="Status diperbarui." />
      <FormField label="Status Baru" required>
        <SelectInput
          value={statusUsulan}
          onChange={(e) => setStatusUsulan(e.target.value)}
          required
        >
          {transitions.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </SelectInput>
      </FormField>
      <FormField label="Catatan Verifikator">
        <TextInput
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Alasan / keterangan (opsional)"
          maxLength={1000}
        />
      </FormField>
      <SubmitButton isSubmitting={status === "loading"}>Simpan Status</SubmitButton>
    </form>
  );
}

export function UbahStatusDialog({
  id,
  currentStatus,
}: {
  id: string;
  currentStatus: string;
}) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm">
          Ubah Status
        </Button>
      }
      title="Ubah Status Usulan"
    >
      {(close) => (
        <UbahStatusForm id={id} currentStatus={currentStatus} onClose={close} />
      )}
    </FormDialog>
  );
}

// ─── Delete button ────────────────────────────────────────────────────────────

export function DeleteUsulanButton({ id }: { id: string }) {
  const { submit, status } = useApiSubmit<Record<string, never>>({
    url: `/api/v1/usulan-kenaikan-pangkat/${id}`,
    method: "DELETE",
    refresh: true,
  });
  return (
    <ConfirmDeleteDialog
      title="Hapus usulan kenaikan pangkat ini?"
      loading={status === "loading"}
      onConfirm={() => submit({})}
      trigger={
        <Button
          type="button"
          variant="link"
          size="sm"
          loading={status === "loading"}
          className="h-auto p-0 text-destructive"
        >
          Hapus
        </Button>
      }
    />
  );
}

// ─── Re-export for page use ───────────────────────────────────────────────────

export { StatusBadge };
