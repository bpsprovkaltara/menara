"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Button, Progress } from "@bpsprovkaltara/design-system";
import { FormDialog } from "@/components/ui/form-dialog";

type SyncResult = {
  processedRows: number;
  created: number;
  updated: number;
  reactivated: number;
  deactivated: number;
  warnings: string[];
};

type SyncState = "idle" | "running" | "success" | "error";

const PHASES = [
  { label: "Mengunggah file", threshold: 35 },
  { label: "Membaca workbook", threshold: 55 },
  { label: "Memvalidasi data", threshold: 72 },
  { label: "Menyinkronkan database", threshold: 92 },
  { label: "Memuat ulang daftar", threshold: 100 },
];

function getPhaseLabel(progress: number): string {
  return PHASES.find((phase) => progress <= phase.threshold)?.label ?? PHASES.at(-1)!.label;
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface-sunken px-3 py-2">
      <div className="text-lg font-semibold text-content-primary">{value}</div>
      <div className="text-xs text-content-tertiary">{label}</div>
    </div>
  );
}

export function PegawaiSyncButton() {
  const router = useRouter();
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<SyncState>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);
  const [result, setResult] = useState<SyncResult | null>(null);

  useEffect(() => {
    if (state !== "running") return;

    const timer = window.setInterval(() => {
      setProgress((current) => {
        if (current < 35) return current;
        if (current < 92) return Math.min(92, current + 2);
        return current;
      });
    }, 450);

    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    return () => xhrRef.current?.abort();
  }, []);

  const resetDialogState = () => {
    xhrRef.current?.abort();
    xhrRef.current = null;
    setFile(null);
    setState("idle");
    setProgress(0);
    setError(null);
    setDetails([]);
    setResult(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) resetDialogState();
  };

  const startSync = () => {
    if (!file || state === "running") return;

    setState("running");
    setProgress(4);
    setError(null);
    setDetails([]);
    setResult(null);

    const formData = new FormData();
    formData.set("file", file);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const uploadProgress = Math.round((event.loaded / event.total) * 31) + 4;
      setProgress(Math.min(35, uploadProgress));
    };

    xhr.onload = () => {
      xhrRef.current = null;
      let payload: {
        success?: boolean;
        data?: SyncResult;
        error?: string;
        details?: string[];
      } = {};

      try {
        payload = JSON.parse(xhr.responseText || "{}") as typeof payload;
      } catch {
        payload = { error: "Respons server tidak valid." };
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload.success && payload.data) {
        setProgress(100);
        setResult(payload.data);
        setState("success");
        router.refresh();
        return;
      }

      setState("error");
      setProgress(100);
      setError(payload.error ?? "Sinkronisasi gagal.");
      setDetails(payload.details ?? []);
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      setState("error");
      setProgress(100);
      setError("Koneksi terputus saat mengunggah file.");
    };

    xhr.open("POST", "/api/v1/pegawai/sync");
    xhr.send(formData);
  };

  const isRunning = state === "running";

  return (
    <FormDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Sinkronisasi Pegawai"
      description="Import roster SIMPEG terbaru untuk memperbarui master pegawai."
      trigger={
        <Button
          type="button"
          variant="outline"
          iconLeft={<Upload className="h-4 w-4" />}
        >
          Import Excel
        </Button>
      }
      className="sm:max-w-xl"
    >
      <div className="space-y-5">
        <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-surface-sunken px-4 py-6 text-center transition-colors hover:border-border-brand hover:bg-brand-primary/5">
          <FileSpreadsheet className="h-8 w-8 text-brand-primary" />
          <span className="text-sm font-medium text-content-primary">
            {file ? file.name : "Pilih file .xls atau .xlsx"}
          </span>
          <span className="text-xs text-content-tertiary">
            File maksimal 8 MB. Data divalidasi penuh sebelum database diubah.
          </span>
          <input
            type="file"
            accept=".xls,.xlsx"
            className="sr-only"
            disabled={isRunning}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>

        {(isRunning || state === "success" || state === "error") && (
          <div className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-content-primary">
                {isRunning ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-brand-primary" />
                ) : state === "success" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                )}
                <span className="truncate">
                  {isRunning
                    ? getPhaseLabel(progress)
                    : state === "success"
                      ? "Sinkronisasi selesai"
                      : "Sinkronisasi gagal"}
                </span>
              </div>
              <span className="font-mono text-xs text-content-tertiary">
                {Math.round(progress)}%
              </span>
            </div>
            <Progress value={progress} />
            {isRunning && (
              <div className="flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-primary" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-primary [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-primary [animation-delay:300ms]" />
              </div>
            )}
          </div>
        )}

        {state === "success" && result && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <SummaryItem label="Diproses" value={result.processedRows} />
              <SummaryItem label="Baru" value={result.created} />
              <SummaryItem label="Update" value={result.updated} />
              <SummaryItem label="Aktif Lagi" value={result.reactivated} />
              <SummaryItem label="Nonaktif" value={result.deactivated} />
            </div>
            {result.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {result.warnings.slice(0, 3).map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {state === "error" && (
          <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <p className="font-medium">{error}</p>
            {details.slice(0, 6).map((detail) => (
              <p key={detail} className="text-xs">
                {detail}
              </p>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={isRunning}
            onClick={() => setOpen(false)}
          >
            Tutup
          </Button>
          <Button
            type="button"
            loading={isRunning}
            disabled={!file || isRunning}
            iconLeft={<Upload className="h-4 w-4" />}
            onClick={startSync}
          >
            Sinkronkan
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
