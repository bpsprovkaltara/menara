"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FileUpload } from "@/presentation/components/ui/file-upload";
import { Label } from "@/presentation/components/ui/label";
import { Progress } from "@/presentation/components/ui/progress";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/presentation/components/ui/radio-group";
import { Checkbox } from "@/presentation/components/forms/inputs";
import { FormDialog } from "@/presentation/components/ui/form-dialog";
import { EventReveal } from "@/presentation/components/app/event-reveal";
import { staggerContainer, staggerItem } from "@/shared/lib/motion";
import { motion } from "motion/react";

type SyncMode = "SAFE_MERGE" | "FULL_SNAPSHOT";
type SyncSummary = {
  processedRows: number;
  created: number;
  updated: number;
  unchanged: number;
  reactivated: number;
  employeeDeactivations: number;
  accountDeactivations: number;
};
type SyncPreview = {
  planDigest: string;
  mode: SyncMode;
  summary: SyncSummary;
  warnings: string[];
  blockers: string[];
  canApply: boolean;
};
type SyncResult = {
  processedRows: number;
  created: number;
  updated: number;
  unchanged: number;
  reactivated: number;
  deactivated: number;
  accountDeactivations: number;
  accountsCreated: number;
  accountEmailConflicts: string[];
  accountsNeedingReview: string[];
  warnings: string[];
};
type SyncState =
  | "idle"
  | "previewing"
  | "preview"
  | "applying"
  | "success"
  | "error";

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface-sunken px-3 py-2">
      <div className="text-lg font-semibold text-content-primary">{value}</div>
      <div className="text-xs text-content-tertiary">{label}</div>
    </div>
  );
}

function DaftarAkun({ judul, pegawai }: { judul: string; pegawai: string[] }) {
  if (pegawai.length === 0) return null;
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
      <p className="font-medium">{judul}</p>
      <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-4">
        {pegawai.map((label, index) => (
          <li key={index}>{label}</li>
        ))}
      </ul>
    </div>
  );
}

function Summary({ summary }: { summary: SyncSummary }) {
  return (
    <motion.div
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={staggerItem}>
        <SummaryItem label="Diproses" value={summary.processedRows} />
      </motion.div>
      <motion.div variants={staggerItem}>
        <SummaryItem label="Baru" value={summary.created} />
      </motion.div>
      <motion.div variants={staggerItem}>
        <SummaryItem label="Update" value={summary.updated} />
      </motion.div>
      <motion.div variants={staggerItem}>
        <SummaryItem label="Tanpa Perubahan" value={summary.unchanged} />
      </motion.div>
      <motion.div variants={staggerItem}>
        <SummaryItem label="Aktif Lagi" value={summary.reactivated} />
      </motion.div>
      <motion.div variants={staggerItem}>
        <SummaryItem label="Nonaktif Pegawai" value={summary.employeeDeactivations} />
      </motion.div>
      <motion.div variants={staggerItem}>
        <SummaryItem label="Nonaktif Akun" value={summary.accountDeactivations} />
      </motion.div>
    </motion.div>
  );
}

export function PegawaiSyncButton({
  canFullSnapshot = false,
}: {
  canFullSnapshot?: boolean;
}) {
  const router = useRouter();
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<SyncMode>("SAFE_MERGE");
  const [confirmed, setConfirmed] = useState(false);
  const [state, setState] = useState<SyncState>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);
  const [preview, setPreview] = useState<SyncPreview | null>(null);
  const [result, setResult] = useState<SyncResult | null>(null);

  useEffect(() => () => xhrRef.current?.abort(), []);

  const busy = state === "previewing" || state === "applying";
  const needsConfirmation =
    preview?.mode === "FULL_SNAPSHOT" &&
    preview.summary.employeeDeactivations > 0;

  const resetPreview = () => {
    setPreview(null);
    setResult(null);
    setConfirmed(false);
    setError(null);
    setDetails([]);
    setProgress(0);
    setState("idle");
  };

  const reset = () => {
    xhrRef.current?.abort();
    xhrRef.current = null;
    setFile(null);
    setMode("SAFE_MERGE");
    resetPreview();
  };

  const request = <T,>(
    endpoint: string,
    nextState: SyncState,
    extra: Record<string, string>,
    onSuccess: (payload: T) => void
  ) => {
    if (!file) return;
    setState(nextState);
    setProgress(8);
    setError(null);
    setDetails([]);
    const formData = new FormData();
    formData.set("file", file);
    formData.set("mode", mode);
    for (const [key, value] of Object.entries(extra)) formData.set(key, value);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setProgress(Math.min(45, Math.round((event.loaded / event.total) * 37) + 8));
    };
    xhr.onload = () => {
      xhrRef.current = null;
      let envelope: {
        success?: boolean;
        data?: T;
        error?: string;
        details?: string[];
      } = {};
      try {
        envelope = JSON.parse(xhr.responseText || "{}") as typeof envelope;
      } catch {
        envelope = { error: "Respons server tidak valid." };
      }
      setProgress(100);
      if (xhr.status >= 200 && xhr.status < 300 && envelope.success && envelope.data) {
        onSuccess(envelope.data);
        return;
      }
      setState("error");
      setError(envelope.error ?? "Sinkronisasi gagal.");
      setDetails(envelope.details ?? []);
    };
    xhr.onerror = () => {
      xhrRef.current = null;
      setProgress(100);
      setState("error");
      setError("Koneksi terputus saat mengunggah file.");
    };
    xhr.open("POST", endpoint);
    xhr.send(formData);
  };

  const startPreview = () =>
    request<SyncPreview>(
      "/api/v1/pegawai/sync/preview",
      "previewing",
      {},
      (data) => {
        setPreview(data);
        setState("preview");
      }
    );

  const startApply = () => {
    if (!preview) return;
    request<SyncResult>(
      "/api/v1/pegawai/sync/apply",
      "applying",
      {
        planDigest: preview.planDigest,
        confirmFullSnapshot: String(confirmed),
      },
      (data) => {
        setResult(data);
        setState("success");
        router.refresh();
      }
    );
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) reset();
      }}
      title="Sinkronisasi Pegawai"
      description="Preview perubahan roster SIMPEG sebelum database diperbarui."
      trigger={
        <Button type="button" variant="outline" size="sm" iconLeft={<Upload className="h-4 w-4" />}>
          Import Excel
        </Button>
      }
      className="sm:max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <a
            href="/pegawai/template-sinkronisasi.xlsx"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <Download className="h-4 w-4" /> Unduh template
          </a>
        </div>

        <FileUpload
          accept=".xls,.xlsx"
          maxSize={20 * 1024 * 1024}
          onReject={() => {
            setFile(null);
            resetPreview();
            setError("File harus .xls atau .xlsx, maksimal 20 MB.");
            setState("error");
          }}
          disabled={busy}
          label={file ? file.name : "Pilih file .xls atau .xlsx"}
          description="Maksimal 20 MB. File divalidasi penuh sebelum dapat diterapkan."
          onFilesChange={(files) => {
            resetPreview();
            const selected = files[0] ?? null;
            setFile(selected);
          }}
        />

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Mode sinkronisasi</legend>
          <RadioGroup
            value={mode}
            disabled={busy}
            onValueChange={(next: string) => {
              setMode(next as SyncMode);
              resetPreview();
            }}
            className="space-y-2"
          >
            <Label className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 font-normal">
              <RadioGroupItem value="SAFE_MERGE" className="mt-0.5" />
              <span className="text-sm">
                <strong>Gabung aman</strong>
                <span className="block text-xs text-content-tertiary">
                  Pegawai yang tidak ada di file tetap dipertahankan.
                </span>
              </span>
            </Label>
            {canFullSnapshot ? (
              <Label className="flex cursor-pointer gap-3 rounded-lg border border-border p-3 font-normal">
                <RadioGroupItem value="FULL_SNAPSHOT" className="mt-0.5" />
                <span className="text-sm">
                  <strong>Snapshot penuh</strong>
                  <span className="block text-xs text-content-tertiary">
                    Pegawai aktif/cuti yang hilang dihapus secara lunak, dan akun aktifnya dinonaktifkan.
                  </span>
                </span>
              </Label>
            ) : null}
          </RadioGroup>
        </fieldset>

        <EventReveal show={busy} id="sync-busy">
          <div className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <RefreshCw className="h-4 w-4 animate-spin text-brand-primary" />
              {state === "previewing" ? "Membuat preview" : "Menerapkan sinkronisasi"}
            </div>
            <Progress value={progress} />
          </div>
        </EventReveal>

        <EventReveal show={Boolean(preview && state !== "success")} id="sync-preview">
          <div className="space-y-3">
            {preview && (
              <>
                <Summary summary={preview.summary} />
                {preview.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    {preview.warnings.slice(0, 6).map((warning) => (
                      <p key={warning}>{warning}</p>
                    ))}
                  </div>
                )}
                {needsConfirmation && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                    <Checkbox
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                      label={`Saya memahami bahwa ${preview.summary.employeeDeactivations} pegawai dan ${preview.summary.accountDeactivations} akun akan dinonaktifkan.`}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </EventReveal>

        <EventReveal show={state === "success" && Boolean(result)} id="sync-success">
          <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4" /> Sinkronisasi selesai.
            </div>
            {result && (
              <>
                <p>
                  {result.created} baru, {result.updated} diperbarui, {result.deactivated}{" "}
                  dinonaktifkan, {result.accountsCreated} akun dibuat.
                </p>
                <DaftarAkun
                  judul="Akun tidak dibuat karena email sudah dipakai akun lain:"
                  pegawai={result.accountEmailConflicts}
                />
                <DaftarAkun
                  judul="Akun nonaktif, terhapus, atau tertaut ke data NIP lama, perlu ditinjau:"
                  pegawai={result.accountsNeedingReview}
                />
              </>
            )}
          </div>
        </EventReveal>

        <EventReveal show={state === "error"} id="sync-error">
          <div className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4" /> {error}
            </div>
            {details.slice(0, 6).map((detail) => (
              <p key={detail} className="text-xs">
                {detail}
              </p>
            ))}
          </div>
        </EventReveal>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
            Tutup
          </Button>
          <Button type="button" variant="outline" loading={state === "previewing"} disabled={!file || busy} onClick={startPreview}>
            Preview
          </Button>
          <Button
            type="button"
            loading={state === "applying"}
            disabled={!preview?.canApply || busy || (needsConfirmation && !confirmed)}
            iconLeft={<Upload className="h-4 w-4" />}
            onClick={startApply}
          >
            Terapkan
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
