"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { AbkMappingOptions, AbkNameMappingInput, AbkNameMappingRow } from "@/core/repositories/IAbkNameMappingStore";
import { abkNameMappingSchema } from "@/shared/validations/abk-name-mapping.validation";
import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Textarea } from "@/presentation/components/ui/textarea";
import { ConfirmDialog } from "@/presentation/components/ui/confirm-action-dialog";
import { SectionCard } from "@/presentation/components/patterns/section-card";

const empty: AbkNameMappingInput = { satkerId: "", namaSumber: "", pegawaiId: "", alasan: "" };
export function PemetaanNamaView({ rows, options }: { rows: AbkNameMappingRow[]; options: AbkMappingOptions }) {
  const router = useRouter();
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
  async function save(event: FormEvent) {
    event.preventDefault();
    const parsed = abkNameMappingSchema.safeParse(form);
    if (!parsed.success) { setError("Lengkapi satker, nama sumber, pegawai tujuan, dan alasan."); return; }
    if (await mutate(editing ? "/api/v1/abk-name-mappings/" + editing : "/api/v1/abk-name-mappings", editing ? "PUT" : "POST", parsed.data)) { setForm(empty); setEditing(null); }
  }
  return <div className="space-y-6">
    {notice ? <p role="status" className="text-sm text-content-secondary">{notice}</p> : null}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    <SectionCard title={editing ? "Ubah pemetaan" : "Tambah pemetaan"}>
      <form onSubmit={save} className="space-y-4">
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="mapping-satker">Satker</Label><select id="mapping-satker" required value={form.satkerId} onChange={(e) => setForm({ ...form, satkerId: e.target.value, pegawaiId: "" })} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="">Pilih satker</option>{options.satker.map((s) => <option key={s.id} value={s.id}>{s.kodeBps} — {s.name}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="mapping-source">Nama sumber workbook</Label><Input id="mapping-source" required maxLength={200} value={form.namaSumber} onChange={(e) => setForm({ ...form, namaSumber: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="mapping-target">Pegawai tujuan</Label><select id="mapping-target" required value={form.pegawaiId} onChange={(e) => setForm({ ...form, pegawaiId: e.target.value })} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><option value="">Pilih pegawai aktif</option>{options.pegawai.filter((p) => p.unitKerjaId === form.satkerId).map((p) => <option key={p.id} value={p.id}>{p.namaLengkap} — {p.nipMasked}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="mapping-reason">Alasan pemetaan</Label><Textarea id="mapping-reason" required maxLength={1000} value={form.alasan} onChange={(e) => setForm({ ...form, alasan: e.target.value })} /></div>
        </fieldset>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan pemetaan"}</Button>{editing ? <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditing(null); setForm(empty); }}>Batal ubah</Button> : null}</div>
      </form>
    </SectionCard>
    <SectionCard title="Pemetaan tersimpan">
      {rows.length === 0 ? <p className="text-sm text-content-secondary">Belum ada pemetaan. Pencocokan nama persis tetap digunakan.</p> : <ul className="divide-y divide-border">{rows.map((row) => <li key={row.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
        <div className="min-w-0 space-y-1 break-words"><p className="font-medium">{row.namaSumber} → {row.pegawai.namaLengkap}</p><p className="text-sm text-content-secondary">{row.satker.kodeBps} — {row.satker.name}</p><p className="text-sm text-content-secondary">{row.alasan}</p></div>
        <div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={() => { setEditing(row.id); setForm({ satkerId: row.satkerId, namaSumber: row.namaSumber, pegawaiId: row.pegawaiId, alasan: row.alasan }); document.getElementById("mapping-source")?.focus(); }}>Ubah</Button><ConfirmDialog title="Hapus pemetaan nama?" description="Impor berikutnya tidak lagi memakai pemetaan ini. Riwayat audit tetap tersimpan." reasonRequired reasonLabel="Alasan penghapusan" confirmLabel="Hapus pemetaan" variant="destructive" busy={busy} error={error} trigger={<Button variant="outline" disabled={busy}>Hapus</Button>} onConfirm={(alasan) => mutate("/api/v1/abk-name-mappings/" + row.id, "DELETE", { alasan })} /></div>
      </li>)}</ul>}
    </SectionCard>
  </div>;
}
