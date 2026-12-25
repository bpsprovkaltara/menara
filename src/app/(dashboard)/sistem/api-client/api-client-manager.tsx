"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw } from "lucide-react";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import { Label } from "@/presentation/components/ui/label";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { FormDialog } from "@/presentation/components/ui/form-dialog";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import {
  ListToolbar,
  type ListToolbarActiveFilter,
} from "@/presentation/components/patterns/list-toolbar";
import { FormField } from "@/presentation/components/forms/FormField";
import {
  Checkbox,
  SelectInput,
  TextInput,
} from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

/**
 * Bentuk `ApiClientJSON` setelah melewati batas HTTP: `Date` menjadi string
 * ISO lewat `JSON.stringify`. Dipakai baik untuk props awal dari server
 * component (di-serialize di `page.tsx`) maupun hasil `fetch` di sini, supaya
 * satu tipe berlaku di kedua sumber.
 */
export type ApiClientRow = {
  id: string;
  name: string;
  description: string | null;
  keyPrefix: string;
  scopes: string[];
  isActive: boolean;
  expiresAt: string | null;
  revokedAt: string | null;
  createdById: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type IssuedKey = { client: ApiClientRow; key: string };

function statusOf(c: ApiClientRow): "aktif" | "dicabut" | "kedaluwarsa" {
  if (c.revokedAt) return "dicabut";
  if (c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now()) return "kedaluwarsa";
  return "aktif";
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

/**
 * Panel key plaintext — tampil tepat sekali setelah create/rotate, lalu
 * hilang begitu dialog ditutup. Tidak pernah ditulis ke `localStorage`,
 * `sessionStorage`, atau `console`; hanya hidup di state komponen ini.
 */
function IssuedKeyPanel({
  issuedKey,
  onDone,
}: {
  issuedKey: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(issuedKey);
    setCopied(true);
  }

  return (
    <div className="space-y-3 pt-2">
      <Alert variant="warning">
        <AlertDescription>
          Key hanya ditampilkan sekali. Salin dan simpan sekarang — key tidak
          dapat dilihat lagi setelah panel ini ditutup.
        </AlertDescription>
      </Alert>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-3">
        <code className="flex-1 break-all text-xs text-foreground">{issuedKey}</code>
        <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
          {copied ? "Tersalin" : "Salin"}
        </Button>
      </div>
      <Button type="button" onClick={onDone} className="w-full">
        Selesai
      </Button>
    </div>
  );
}

function CreateClientForm({
  scopeOptions,
  onCreated,
  onClose,
}: {
  scopeOptions: string[];
  onCreated: (client: ApiClientRow) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scopes, setScopes] = useState<string[]>(scopeOptions);
  const [issued, setIssued] = useState<IssuedKey | null>(null);
  const { submit, status, error } = useApiSubmit<
    { name: string; description: string | null; scopes: string[] },
    IssuedKey
  >({
    url: "/api/v1/api-clients",
    method: "POST",
    onSuccess: (data) => setIssued(data),
  });

  function toggleScope(scope: string) {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await submit({ name, description: description.trim() || null, scopes });
  }

  function handleDone() {
    if (issued) onCreated(issued.client);
    setIssued(null);
    onClose();
  }

  if (issued) {
    return <IssuedKeyPanel issuedKey={issued.key} onDone={handleDone} />;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <StatusBanner status={status} error={error} />
      <section className="space-y-4">
      <FormField label="Nama" required hint="huruf kecil, angka, tanda hubung">
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="mis. suaraku"
          minLength={3}
          maxLength={64}
          pattern="^[a-z0-9][a-z0-9-]*$"
          required
        />
      </FormField>
      <FormField label="Deskripsi">
        <TextInput
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Opsional"
          maxLength={280}
        />
      </FormField>
      <FormField label="Scope" required>
        <div className="space-y-1">
          {scopeOptions.map((scope) => (
            <div key={scope}>
              <Checkbox
                label={scope}
                checked={scopes.includes(scope)}
                onChange={() => toggleScope(scope)}
              />
            </div>
          ))}
        </div>
      </FormField>
      </section>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <SubmitButton isSubmitting={status === "loading"} disabled={scopes.length === 0}>
          Terbitkan
        </SubmitButton>
      </div>
    </form>
  );
}

function CreateClientSheet({
  scopeOptions,
  onCreated,
}: {
  scopeOptions: string[];
  onCreated: (client: ApiClientRow) => void;
}) {
  return (
    <FormSheet
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Terbitkan client
        </Button>
      }
      title="Terbitkan API Client"
      description="Key hanya ditampilkan sekali setelah dibuat."
    >
      {(close) => (
        <CreateClientForm
          scopeOptions={scopeOptions}
          onCreated={onCreated}
          onClose={close}
        />
      )}
    </FormSheet>
  );
}

function RotateClientForm({
  id,
  onRotated,
  onClose,
}: {
  id: string;
  onRotated: (client: ApiClientRow) => void;
  onClose: () => void;
}) {
  const [issued, setIssued] = useState<IssuedKey | null>(null);
  const { submit, status, error } = useApiSubmit<Record<string, never>, IssuedKey>({
    url: `/api/v1/api-clients/${id}/rotate`,
    onSuccess: (data) => setIssued(data),
  });

  function handleDone() {
    if (issued) onRotated(issued.client);
    setIssued(null);
    onClose();
  }

  if (issued) {
    return <IssuedKeyPanel issuedKey={issued.key} onDone={handleDone} />;
  }

  return (
    <div className="space-y-3 pt-2">
      <StatusBanner status={status} error={error} />
      <p className="text-sm text-muted-foreground">
        Memutus: key lama langsung tidak berlaku begitu key baru diterbitkan.
        Konsumen harus memasang key baru pada saat yang sama.
      </p>
      <Button
        type="button"
        loading={status === "loading"}
        disabled={status === "loading"}
        onClick={() => submit({})}
        className="w-full"
      >
        Putar Key
      </Button>
    </div>
  );
}

function RotateClientDialog({
  id,
  name,
  onRotated,
}: {
  id: string;
  name: string;
  onRotated: (client: ApiClientRow) => void;
}) {
  return (
    <FormDialog
      trigger={
        <Button
          type="button"
          variant="outline"
          size="sm"
          iconLeft={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Putar key
        </Button>
      }
      title={`Putar Key — ${name}`}
    >
      {(close) => (
        <RotateClientForm id={id} onRotated={onRotated} onClose={close} />
      )}
    </FormDialog>
  );
}

function RevokeClientButton({
  id,
  name,
  onRevoked,
}: {
  id: string;
  name: string;
  onRevoked: (client: ApiClientRow) => void;
}) {
  const { submit, status, error } = useApiSubmit<Record<string, never>, ApiClientRow>({
    url: `/api/v1/api-clients/${id}`,
    method: "DELETE",
    onSuccess: (data) => onRevoked(data),
  });

  return (
    <ConfirmDialog
      showReason={false}
      variant="destructive"
      title={`Cabut API client "${name}"?`}
      description="Baris tetap tersimpan untuk jejak audit, tetapi key ini langsung berhenti berfungsi. Tindakan ini tidak dapat dibatalkan dari sini."
      confirmLabel="Cabut"
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={
        <Button type="button" variant="outline" size="sm" className="text-destructive">
          Cabut
        </Button>
      }
    />
  );
}

export function ApiClientManager({
  clients: initialClients,
  scopeOptions,
  initialFilter = { q: "", status: "" },
}: {
  clients: ApiClientRow[];
  scopeOptions: string[];
  initialFilter?: { q: string; status: string };
}) {
  const router = useRouter();
  const [clients, setClients] = useState(initialClients);

  function navigate(next: { q?: string; status?: string }, opts?: { replace?: boolean }) {
    const merged = { ...initialFilter, ...next };
    const params = new URLSearchParams();
    if (merged.q.trim()) params.set("q", merged.q.trim());
    if (merged.status) params.set("status", merged.status);
    const qs = params.toString();
    const href = qs ? `/sistem/api-client?${qs}` : "/sistem/api-client";
    if (opts?.replace) router.replace(href);
    else router.push(href);
  }

  function upsert(client: ApiClientRow) {
    setClients((prev) => {
      const exists = prev.some((c) => c.id === client.id);
      return exists
        ? prev.map((c) => (c.id === client.id ? client : c))
        : [client, ...prev];
    });
  }

  const activeFilters: ListToolbarActiveFilter[] = [];
  if (initialFilter.status) {
    activeFilters.push({
      key: "status",
      label: `Status: ${initialFilter.status === "aktif" ? "Aktif" : "Dicabut"}`,
      onRemove: () => navigate({ status: "" }),
    });
  }
  const hasAnyFilter = Boolean(initialFilter.q || initialFilter.status);

  return (
    <div className="space-y-4">
      <ListToolbar
        // Tanpa q di key: kotak cari (live) mengikuti URL sendiri; remount membuang fokus.
        key={initialFilter.status}
        summary={`${clients.length} client · ${clients.filter((c) => statusOf(c) === "aktif").length} aktif`}
        search={{
          label: "Cari nama, deskripsi, atau prefix API client",
          placeholder: "Cari nama atau prefix key…",
          defaultValue: initialFilter.q,
          live: true,
          onSubmit: (value, { live }) => navigate({ q: value }, { replace: live }),
        }}
        filters={
          <div className="space-y-1.5">
            <Label htmlFor="filter-api-client-status">Status</Label>
            <SelectInput
              id="filter-api-client-status"
              value={initialFilter.status}
              onChange={(e) => navigate({ status: e.target.value })}
            >
              <option value="">Semua status</option>
              <option value="aktif">Aktif</option>
              <option value="dicabut">Dicabut</option>
            </SelectInput>
          </div>
        }
        activeFilters={activeFilters}
        onReset={
          hasAnyFilter ? () => navigate({ q: "", status: "" }) : undefined
        }
        actions={<CreateClientSheet scopeOptions={scopeOptions} onCreated={upsert} />}
      />

      <DataTableCard>
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Nama</TableHead>
              <TableHead>Deskripsi</TableHead>
              <TableHead>Key</TableHead>
              <TableHead>Scope</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Terakhir dipakai</TableHead>
              <TableHead>Dibuat</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.length === 0 && (
              <TableEmpty
                colSpan={8}
                title={
                  hasAnyFilter
                    ? "Tidak ada API client yang cocok"
                    : "Belum ada API client"
                }
                description={
                  hasAnyFilter
                    ? "Ubah kata kunci atau reset filter."
                    : "Terbitkan client pertama lewat tombol di atas."
                }
              />
            )}
            {clients.map((c) => {
              const status = statusOf(c);
              return (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {c.description ?? "—"}
                  </TableCell>
                  <TableCell>
                    <code className="text-xs text-muted-foreground">{c.keyPrefix}…</code>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {c.scopes.join(", ")}
                  </TableCell>
                  <TableCell>
                    {status === "aktif" && <StatusBadge variant="approved">Aktif</StatusBadge>}
                    {status === "dicabut" && (
                      <StatusBadge variant="destructive">Dicabut</StatusBadge>
                    )}
                    {status === "kedaluwarsa" && (
                      <StatusBadge variant="pending">Kedaluwarsa</StatusBadge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {fmtDateTime(c.lastUsedAt)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {fmtDateTime(c.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    {status !== "dicabut" ? (
                      <div className="flex items-center justify-end gap-2">
                        <RotateClientDialog id={c.id} name={c.name} onRotated={upsert} />
                        <RevokeClientButton id={c.id} name={c.name} onRevoked={upsert} />
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
