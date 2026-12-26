"use client";

import { Fragment, useMemo, useState } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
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
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import {
  ListToolbar,
  type ListToolbarActiveFilter,
} from "@/presentation/components/patterns/list-toolbar";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { useFilterNavigation } from "@/presentation/hooks/use-filter-navigation";
import { TextInput } from "@/presentation/components/forms/inputs";
import { FormField } from "@/presentation/components/forms/FormField";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { JENIS_JABATAN_LABELS } from "@/shared/constants";
import type { JabatanRingkas } from "@/core/use-cases/jabatan/KatalogJabatan";

function TambahJabatan({ onDone }: { onDone: () => void }) {
  const [nama, setNama] = useState("");
  const { submit, status, error } = useApiSubmit<{ nama: string }>({
    url: "/api/v1/jabatan",
    method: "POST",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit({ nama });
      }}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />
      <FormField
        label="Nama jabatan"
        required
        hint="Tulis bentuk bakunya tanpa nama unit — mis. “Statistisi Ahli Pertama”, bukan “Statistisi Ahli Pertama BPS Provinsi”. Sufiks unit akan dibuang otomatis, dan jenis serta jenjangnya diturunkan dari nama."
      >
        <TextInput
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          required
        />
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton isSubmitting={status === "loading"}>
          Tambah Jabatan
        </SubmitButton>
      </div>
    </form>
  );
}

function TambahAlias({
  jabatan,
  onDone,
}: {
  jabatan: JabatanRingkas;
  onDone: () => void;
}) {
  const [alias, setAlias] = useState("");
  const { submit, status, error } = useApiSubmit<{ alias: string }>({
    url: `/api/v1/jabatan/${jabatan.id}/alias`,
    method: "POST",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit({ alias });
      }}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />
      <FormField
        label={`Ejaan alternatif untuk “${jabatan.nama}”`}
        required
        hint="Tulis persis seperti yang muncul di sumber data — mis. “Analis Pengelolaan Keuangan APBN Ahli Muda”. Impor berikutnya akan mengenali ejaan ini tanpa perubahan kode."
      >
        <TextInput
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          required
        />
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton isSubmitting={status === "loading"}>
          Tambah Alias
        </SubmitButton>
      </div>
    </form>
  );
}

function AksiNonaktif({ jabatan }: { jabatan: JabatanRingkas }) {
  const { submit, status, error } = useApiSubmit({
    url: `/api/v1/jabatan/${jabatan.id}`,
    method: "PATCH",
    refresh: true,
  });

  return (
    <ConfirmDialog
      showReason={false}
      title={jabatan.aktif ? "Nonaktifkan jabatan ini?" : "Aktifkan kembali?"}
      description={
        jabatan.aktif
          ? `“${jabatan.nama}” tidak akan ditawarkan lagi saat membuat formasi baru. Formasi yang sudah memakainya tetap sah.`
          : `“${jabatan.nama}” akan muncul lagi sebagai pilihan saat membuat formasi.`
      }
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({ aktif: !jabatan.aktif })}
      trigger={
        <Button size="sm" variant="ghost">
          {jabatan.aktif ? "Nonaktifkan" : "Aktifkan"}
        </Button>
      }
    />
  );
}

function HapusAlias({
  jabatanId,
  aliasId,
  alias,
}: {
  jabatanId: string;
  aliasId: string;
  alias: string;
}) {
  const { submit, status, error } = useApiSubmit({
    url: `/api/v1/jabatan/${jabatanId}/alias/${aliasId}`,
    method: "DELETE",
    refresh: true,
  });

  return (
    <ConfirmDialog
      showReason={false}
      title="Hapus ejaan alternatif ini?"
      description={`Impor berikutnya tidak akan lagi mengenali “${alias}”.`}
      busy={status === "loading"}
      error={error}
      onConfirm={() => submit({})}
      trigger={
        <button
          type="button"
          aria-label={`Hapus alias ${alias}`}
          title="Hapus alias"
          className="rounded p-0.5 text-content-secondary transition-[color,transform] duration-fast ease-out hover:text-destructive active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
        >
          <Trash2 className="h-3 w-3" aria-hidden />
        </button>
      }
    />
  );
}

export function KatalogJabatanView({
  daftar,
  search,
  summary,
}: {
  daftar: JabatanRingkas[];
  search: string;
  summary: string;
}) {
  const { navigate, reset } = useFilterNavigation("/perencanaan/jabatan");
  const activeFilters: ListToolbarActiveFilter[] = search
    ? [{ key: "search", label: `Cari: ${search}`, onRemove: () => navigate({ search: "" }) }]
    : [];

  // Dikelompokkan per rumpun: jenjang satu bidang keahlian berdampingan, yang
  // adalah bentuk yang dipakai orang saat membaca struktur pegawai.
  const perRumpun = useMemo(() => {
    const grup = new Map<string, JabatanRingkas[]>();
    for (const row of daftar) {
      grup.set(row.rumpun, [...(grup.get(row.rumpun) ?? []), row]);
    }
    return [...grup.entries()];
  }, [daftar]);

  return (
    <div className="space-y-4">
      <ListToolbar
        // Tanpa `key={search}`: kotak cari (live) mengikuti URL sendiri saat tidak difokus; remount membuang fokus.
        summary={summary}
        search={{
          label: "Cari jabatan atau ejaannya",
          placeholder: "Statistisi, Pranata Komputer…",
          defaultValue: search,
          live: true,
          onSubmit: (value, { live }) => navigate({ search: value }, { replace: live }),
        }}
        activeFilters={activeFilters}
        onReset={search ? reset : undefined}
        actions={
          <FormSheet
            trigger={
              <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
                Tambah Jabatan
              </Button>
            }
            title="Tambah Jabatan"
            description="Jabatan baru untuk katalog. Nama ditulis dalam bentuk baku, tanpa nama unit."
          >
            {(close) => <TambahJabatan onDone={close} />}
          </FormSheet>
        }
      />

      <DataTableCard>
        <Table className="table-polished">
          <TableHeader>
            <TableRow>
              <TableHead>Jabatan</TableHead>
              <TableHead>Jenis</TableHead>
              <TableHead className="text-right">Dipakai</TableHead>
              <TableHead>Ejaan alternatif</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {daftar.length === 0 && (
              <TableEmpty
                colSpan={5}
                title={search ? "Tidak ada jabatan yang cocok" : "Katalog masih kosong"}
                description={
                  search
                    ? "Coba kata kunci lain, atau cari lewat ejaan alternatifnya."
                    : "Jalankan pengisian awal dari workbook ABK, atau tambahkan jabatan pertama secara manual."
                }
              />
            )}
            {perRumpun.map(([rumpun, anggota]) => (
              <Fragment key={rumpun}>
                {anggota.length > 1 && (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="bg-surface-sunken text-xs font-semibold uppercase tracking-wide text-content-secondary"
                    >
                      {rumpun}
                      <span className="ml-2 font-normal normal-case">
                        {anggota.length} jenjang ·{" "}
                        {anggota.reduce((n, row) => n + row.jumlahPegawai, 0)} pegawai
                      </span>
                    </TableCell>
                  </TableRow>
                )}
                {anggota.map((jabatan) => (
              <TableRow key={jabatan.id}>
                <TableCell className="align-top">
                  <div className="font-medium text-content-primary">
                    {jabatan.nama}
                  </div>
                  <div className="text-xs text-content-secondary">
                    rumpun {jabatan.rumpun}
                  </div>
                  {jabatan.digantikanOleh && (
                    <div className="text-xs text-content-secondary">
                      digantikan oleh {jabatan.digantikanOleh.nama}
                    </div>
                  )}
                  {(jabatan.pimpinanUnit || !jabatan.aktif) && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {jabatan.pimpinanUnit && (
                        <StatusBadge variant="secondary">Pimpinan unit</StatusBadge>
                      )}
                      {!jabatan.aktif && (
                        <StatusBadge variant="outline">nonaktif</StatusBadge>
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell className="align-top whitespace-nowrap">
                  {JENIS_JABATAN_LABELS[jabatan.jenisJabatan]}
                  {jabatan.jenjangJabatan && (
                    <div className="text-xs text-content-secondary">
                      {jabatan.jenjangJabatan}
                    </div>
                  )}
                </TableCell>
                <TableCell className="align-top whitespace-nowrap text-right tabular-nums">
                  {jabatan.jumlahFormasi} formasi
                  <div className="text-xs text-content-secondary">
                    {jabatan.jumlahPegawai} pegawai
                  </div>
                </TableCell>
                <TableCell className="align-top">
                  <ul className="flex flex-wrap gap-1.5">
                    {jabatan.alias.map((alias) => (
                      <li
                        key={alias.id}
                        className="inline-flex items-center gap-1 rounded-full bg-surface-sunken px-2 py-0.5 text-xs text-content-secondary"
                      >
                        <Tag className="h-3 w-3" aria-hidden />
                        {alias.alias}
                        <HapusAlias
                          jabatanId={jabatan.id}
                          aliasId={alias.id}
                          alias={alias.alias}
                        />
                      </li>
                    ))}
                  </ul>
                </TableCell>
                <TableCell className="align-top whitespace-nowrap text-right">
                  <FormSheet
                    trigger={
                      <Button size="sm" variant="ghost">
                        Tambah alias
                      </Button>
                    }
                    title="Tambah Ejaan Alternatif"
                    description="Ejaan lain yang menunjuk jabatan yang sama."
                  >
                    {(close) => <TambahAlias jabatan={jabatan} onDone={close} />}
                  </FormSheet>
                  <AksiNonaktif jabatan={jabatan} />
                </TableCell>
              </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </DataTableCard>
    </div>
  );
}
