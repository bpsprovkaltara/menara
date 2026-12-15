"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { AbkMappingOptions, AbkNameMappingInput, AbkNameMappingRow } from "@/core/repositories/IAbkNameMappingStore";
import { abkNameMappingSchema } from "@/shared/validations/abk-name-mapping.validation";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Textarea } from "@/presentation/components/ui/textarea";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { ConfirmDialog } from "@/presentation/components/ui/confirm-action-dialog";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { DataTableCard } from "@/presentation/components/patterns/data-table-card";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/presentation/components/ui/table";
import { TableEmpty } from "@/presentation/components/ui/table-empty";
import { AppLinkButton } from "@/presentation/lib/ds-link";

const empty: AbkNameMappingInput = { satkerId: "", namaSumber: "", pegawaiId: "", alasan: "" };
export function PemetaanNamaView({ rows, options }: { rows: AbkNameMappingRow[]; options: AbkMappingOptions }) {
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  async function mutate(url: string, method: string, body: unknown) {
    setBusy(true); setError(null); setNotice(null);
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) { const result = await response.json(); throw new Error(result.error ?? "Pemetaan gagal disimpan."); }
      setNotice(method === "DELETE" ? "Pemetaan dihapus. Riwayat audit tetap tersimpan." : "Pemetaan disimpan. Buat preview ABK baru sebelum apply.");
      router.refresh(); return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Koneksi gagal. Coba lagi."); return false; }
    finally { setBusy(false); }
  }
  function openForm(row?: AbkNameMappingRow) {
    setEditing(row?.id ?? null);
    setForm(row ? { satkerId: row.satkerId, namaSumber: row.namaSumber, pegawaiId: row.pegawaiId, alasan: row.alasan } : empty);
    setError(null);
    setSheetOpen(true);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const parsed = abkNameMappingSchema.safeParse(form);
    if (!parsed.success) { setError("Lengkapi satker, nama sumber, pegawai tujuan, dan alasan."); return; }
    if (await mutate(editing ? "/api/v1/abk-name-mappings/" + editing : "/api/v1/abk-name-mappings", editing ? "PUT" : "POST", parsed.data)) { setForm(empty); setEditing(null); setSheetOpen(false); }
  }
  return <div className="space-y-4">
    <ListToolbar
      summary={`${rows.length} pemetaan`}
      actions={<>
        <AppLinkButton href="/perencanaan" variant="outline" size="sm">Kembali ke impor ABK</AppLinkButton>
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />} onClick={() => openForm()}>Tambah pemetaan</Button>
      </>}
    />
    {!sheetOpen && notice ? <p role="status" className="text-sm text-content-secondary">{notice}</p> : null}
    {!sheetOpen && error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    <FormSheet
      open={sheetOpen}
      onOpenChange={setSheetOpen}
      title={editing ? "Ubah pemetaan" : "Tambah pemetaan"}
      description="Hubungkan ejaan workbook ke pegawai aktif pada satker yang sama. Setiap perubahan dicatat bersama alasan."
    >
      <form onSubmit={save} className="space-y-6">
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <fieldset disabled={busy} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="mapping-satker">Satker</Label><SelectInput id="mapping-satker" value={form.satkerId} onChange={(e) => setForm({ ...form, satkerId: e.target.value, pegawaiId: "" })}><option value="">Pilih satker</option>{options.satker.map((s) => <option key={s.id} value={s.id}>{s.kodeBps} — {s.name}</option>)}</SelectInput></div>
          <div className="space-y-2"><Label htmlFor="mapping-source">Nama sumber workbook</Label><Input id="mapping-source" required maxLength={200} value={form.namaSumber} onChange={(e) => setForm({ ...form, namaSumber: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="mapping-target">Pegawai tujuan</Label><SelectInput id="mapping-target" value={form.pegawaiId} onChange={(e) => setForm({ ...form, pegawaiId: e.target.value })}><option value="">Pilih pegawai aktif</option>{options.pegawai.filter((p) => p.unitKerjaId === form.satkerId).map((p) => <option key={p.id} value={p.id}>{p.namaLengkap} — {p.nipMasked}</option>)}</SelectInput></div>
          <div className="space-y-2"><Label htmlFor="mapping-reason">Alasan pemetaan</Label><Textarea id="mapping-reason" required maxLength={1000} value={form.alasan} onChange={(e) => setForm({ ...form, alasan: e.target.value })} /></div>
        </fieldset>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setSheetOpen(false)}>Batal</Button>
          <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan pemetaan"}</Button>
        </div>
      </form>
    </FormSheet>
    <DataTableCard>
      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Nama sumber</TableHead>
            <TableHead>Pegawai</TableHead>
            <TableHead>Satker</TableHead>
            <TableHead>Alasan</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && <TableEmpty colSpan={5} title="Belum ada pemetaan" description="Pencocokan nama persis tetap digunakan." />}
          {rows.map((row) => <TableRow key={row.id}>
            <TableCell className="align-top font-medium break-words">{row.namaSumber}</TableCell>
            <TableCell className="align-top break-words">{row.pegawai.namaLengkap}</TableCell>
            <TableCell className="align-top text-content-secondary">{row.satker.kodeBps} — {row.satker.name}</TableCell>
            <TableCell className="align-top text-content-secondary break-words">{row.alasan}</TableCell>
            <TableCell className="align-top whitespace-nowrap text-right">
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => openForm(row)}>Ubah</Button>
              <ConfirmDialog title="Hapus pemetaan nama?" description="Impor berikutnya tidak lagi memakai pemetaan ini. Riwayat audit tetap tersimpan." reasonRequired reasonLabel="Alasan penghapusan" confirmLabel="Hapus pemetaan" variant="destructive" busy={busy} error={error} trigger={<Button size="sm" variant="ghost" disabled={busy}>Hapus</Button>} onConfirm={(alasan) => mutate("/api/v1/abk-name-mappings/" + row.id, "DELETE", { alasan })} />
            </TableCell>
          </TableRow>)}
        </TableBody>
      </Table>
    </DataTableCard>
  </div>;
}
