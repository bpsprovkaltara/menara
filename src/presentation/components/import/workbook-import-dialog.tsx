"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Upload,
} from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { FileUpload } from "@/presentation/components/ui/file-upload";
import { Progress } from "@/presentation/components/ui/progress";
import { FormDialog } from "@/presentation/components/ui/form-dialog";
import { EventReveal } from "@/presentation/components/app/event-reveal";
import { staggerContainer, staggerItem } from "@/shared/lib/motion";
import { motion } from "motion/react";

type ImportKind = "ABK" | "PAK";

type ImportPreview = {
  kind: ImportKind;
  fileName: string;
  planDigest?: string;
  summary: Record<string, number | string | null>;
  warnings: unknown[];
  blockers: unknown[];
  conflicts: unknown[];
  rejected: unknown[];
  canApply: boolean;
};

type ImportApplyResult = {
  kind: ImportKind;
  fileName: string;
  summary: Record<string, number | string | null>;
  applied: boolean;
  alreadyApplied?: boolean;
  imported?: number;
  unchanged?: number;
};

type Envelope<T> = {
  success?: boolean;
  data?: T;
  error?: string;
  details?: unknown[];
};

type DialogState = "idle" | "previewing" | "preview" | "applying" | "success" | "error";

const SUMMARY_LABELS: Record<string, string> = {
  targetFormasi: "Target Formasi",
  targetKebutuhan: "Target Kebutuhan",
  targetAssignments: "Target Penugasan",
  createFormasi: "Buat Formasi",
  updateFormasi: "Update Formasi",
  upsertKebutuhan: "Upsert Kebutuhan",
  createAssignments: "Buat Penugasan",
  exactMatches: "Match Exact",
  overrideMatches: "Override",
  satkerConflicts: "Konflik Satker",
  unmatched: "Unmatched",
  blockers: "Blocker",
  employeeRows: "Baris Pegawai",
  validAnchors: "Anchor Valid",
  creates: "Buat Anchor",
  unchanged: "Sudah Sama",
  conflicts: "Konflik",
  rejected: "Ditolak",
  workbookIssues: "Isu Workbook",
  existingBatchStatus: "Status Batch",
};

function stringify(item: unknown): string {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
  }
  return JSON.stringify(item);
}

function parseEnvelope<T>(xhr: XMLHttpRequest): Envelope<T> {
  try {
    return JSON.parse(xhr.responseText || "{}") as Envelope<T>;
  } catch {
    return { error: "Respons server tidak valid." };
  }
}

function SummaryGrid({ summary }: { summary: Record<string, number | string | null> }) {
  const entries = Object.entries(summary);
  return (
    <motion.div
      className="grid grid-cols-2 gap-2 sm:grid-cols-3"
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
    >
      {entries.map(([key, value]) => (
        <motion.div
          key={key}
          variants={staggerItem}
          className="rounded-lg border border-border bg-surface-sunken px-3 py-2"
        >
          <div className="truncate text-base font-semibold text-content-primary">
            {value ?? "-"}
          </div>
          <div className="text-xs text-content-tertiary">
            {SUMMARY_LABELS[key] ?? key}
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}

function MessageList({
  title,
  items,
  variant = "warning",
}: {
  title: string;
  items: unknown[];
  variant?: "warning" | "danger";
}) {
  if (items.length === 0) return null;
  const className =
    variant === "danger"
      ? "border-destructive/30 bg-destructive/5 text-destructive"
      : "border-amber-200 bg-amber-50 text-amber-900";
  return (
    <div className={`space-y-1 rounded-lg border px-3 py-2 text-xs ${className}`}>
      <p className="font-medium">{title}</p>
      {items.slice(0, 6).map((item, index) => (
        <p key={index}>{stringify(item)}</p>
      ))}
      {items.length > 6 && <p>{items.length - 6} item lain tidak ditampilkan.</p>}
    </div>
  );
}

export function WorkbookImportDialog({
  kind,
  title,
  description,
  previewEndpoint,
  applyEndpoint,
}: {
  kind: ImportKind;
  title: string;
  description: string;
  previewEndpoint: string;
  applyEndpoint: string;
}) {
  const router = useRouter();
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const perluRefresh = useRef(false);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<DialogState>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<unknown[]>([]);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportApplyResult | null>(null);

  useEffect(() => () => xhrRef.current?.abort(), []);

  useEffect(() => {
    if (state !== "previewing" && state !== "applying") return;
    const timer = window.setInterval(() => {
      setProgress((current) => Math.min(92, current + 3));
    }, 400);
    return () => window.clearInterval(timer);
  }, [state]);

  const reset = () => {
    xhrRef.current?.abort();
    xhrRef.current = null;
    setFile(null);
    setState("idle");
    setProgress(0);
    setError(null);
    setDetails([]);
    setPreview(null);
    setResult(null);
  };

  const ubahOpen = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) return;
    reset();
    if (perluRefresh.current) {
      perluRefresh.current = false;
      router.refresh();
    }
  };

  const request = <T,>(endpoint: string, nextState: DialogState, onSuccess: (data: T) => void) => {
    if (!file) return;
    setState(nextState);
    setProgress(8);
    setError(null);
    setDetails([]);
    const formData = new FormData();
    formData.set("file", file);
    if (nextState === "applying" && preview?.planDigest) formData.set("planDigest", preview.planDigest);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setProgress(Math.min(40, Math.round((event.loaded / event.total) * 32) + 8));
    };
    xhr.onload = () => {
      xhrRef.current = null;
      const payload = parseEnvelope<T>(xhr);
      if (xhr.status >= 200 && xhr.status < 300 && payload.success && payload.data) {
        setProgress(100);
        onSuccess(payload.data);
        return;
      }
      setProgress(100);
      setState("error");
      setError(payload.error ?? "Import gagal.");
      setDetails(payload.details ?? []);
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

  const startPreview = () => {
    request<ImportPreview>(previewEndpoint, "previewing", (data) => {
      setPreview(data);
      setResult(null);
      setState("preview");
    });
  };

  const startApply = () => {
    request<ImportApplyResult>(applyEndpoint, "applying", (data) => {
      setResult(data);
      setState("success");
      // Refresh only on close: new data can unmount this dialog's parent
      // (the /perencanaan empty state) before the success message is read.
      perluRefresh.current = true;
    });
  };

  const busy = state === "previewing" || state === "applying";

  return (
    <FormDialog
      open={open}
      onOpenChange={ubahOpen}
      title={title}
      description={description}
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          iconLeft={<Upload className="h-4 w-4" />}
        >
          Import {kind}
        </Button>
      }
      className="sm:max-w-2xl"
    >
      <div className="space-y-5">
        <FileUpload
          accept=".xls,.xlsx"
          disabled={busy}
          label={file ? file.name : "Pilih file .xls atau .xlsx"}
          description="Preview wajib ditinjau sebelum diterapkan. File maksimal 20 MB."
          onFilesChange={(files) => {
            setFile(files[0] ?? null);
            setPreview(null);
            setResult(null);
            setState("idle");
          }}
        />

        <EventReveal show={busy} id="import-busy">
          <div className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <RefreshCw className="h-4 w-4 animate-spin text-brand-primary" />
                {state === "previewing" ? "Membuat preview" : "Menerapkan import"}
              </div>
              <span className="font-mono text-xs text-content-tertiary">
                {Math.round(progress)}%
              </span>
            </div>
            <Progress value={progress} />
          </div>
        </EventReveal>

        <EventReveal show={Boolean(preview && state !== "success")} id="import-preview">
          <div className="space-y-3">
            {preview && (
              <>
                <SummaryGrid summary={preview.summary} />
                <MessageList title="Blocker" items={preview.blockers} variant="danger" />
                <MessageList title="Konflik" items={preview.conflicts} variant="danger" />
                <MessageList title="Ditolak" items={preview.rejected} variant="danger" />
                <MessageList title="Peringatan" items={preview.warnings} />
              </>
            )}
          </div>
        </EventReveal>

        <EventReveal show={state === "success" && Boolean(result)} id="import-success">
          <div className="space-y-3">
            {result && (
              <>
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  {result.alreadyApplied
                    ? "File sudah pernah diterapkan; database tidak berubah."
                    : "Import selesai diterapkan."}
                </div>
                <SummaryGrid summary={result.summary} />
              </>
            )}
          </div>
        </EventReveal>

        <EventReveal show={state === "error"} id="import-error">
          <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </div>
            {details.slice(0, 6).map((detail, index) => (
              <p key={index} className="text-xs">
                {stringify(detail)}
              </p>
            ))}
          </div>
        </EventReveal>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={() => ubahOpen(false)}>
            Tutup
          </Button>
          <Button type="button" variant="outline" loading={state === "previewing"} disabled={!file || busy} onClick={startPreview}>
            Preview
          </Button>
          <Button
            type="button"
            loading={state === "applying"}
            disabled={!preview?.canApply || busy}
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
