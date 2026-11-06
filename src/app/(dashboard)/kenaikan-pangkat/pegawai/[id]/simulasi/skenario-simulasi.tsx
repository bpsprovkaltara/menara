"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";
import { FormField } from "@/presentation/components/forms/FormField";
import { NumberInput, SelectInput, TextInput } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import type { SubmitStatus } from "@/presentation/components/forms/StatusBanner";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { EventReveal } from "@/presentation/components/app/event-reveal";
import {
  hitungProyeksiMultiTahun,
  buildAkPerBulan,
  cariPeriodeUsulanTerdekat,
  type ProyeksiMultiBulan,
} from "@/shared/utils/pak";
import type { JenisSkenario } from "@/generated/prisma/client";

interface PredikatOption {
  id: string;
  nama: string;
  pengali: number;
}

interface AkBulananRow {
  tahun: number;
  bulan: number;
  akFinal: number;
}

interface DetailItem {
  tahun: number;
  bulan: number;
  predikatSkpId?: string | null;
  akManual?: number | null;
}

interface SavedScenario {
  id: string;
  nama: string;
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  predikatAsumsiId: string | null;
  predikatAsumsiNama: string | null;
  catatan: string | null;
  details: DetailItem[];
}

interface PeriodeSimple {
  tahun: number;
  bulan: number;
  nama: string;
}

interface Props {
  pegawaiId: string;
  namaLengkap: string;
  koefisienTahunan: number | null;
  nilaiPakAwal: number | null;
  batasAtas: number | null;
  tahunSekarang: number;
  bulanSekarang: number;
  predikatOptions: PredikatOption[];
  akBulananData: AkBulananRow[];
  periodes: PeriodeSimple[];
  savedScenarios: SavedScenario[];
  namaBulan: readonly string[];
}

interface ProyeksiHasil {
  naik: { tahun: number; bulan: number } | null;
  totalBulan: number;
  sisaAk: number | null;
  proyeksi: ProyeksiMultiBulan[];
}

const JENIS_LABEL: Record<JenisSkenario, string> = {
  FIXED_PREDIKAT: "Predikat Tetap",
  CUSTOM_BULANAN: "Predikat per Bulan",
  MANUAL_AK: "AK Manual per Bulan",
  AKTUAL_PLUS_PROYEKSI: "Aktual + Proyeksi",
};

function komputasiLokal(
  jenis: JenisSkenario,
  tahunMulai: number,
  bulanMulai: number,
  predikatAsumsiId: string,
  predikatOptions: PredikatOption[],
  akBulananData: AkBulananRow[],
  details: DetailItem[],
  koef: number,
  nilaiPakAwal: number,
  batasAtas: number | null
): ProyeksiHasil {
  const predikat = predikatOptions.find((p) => p.id === predikatAsumsiId);
  const pengaliAsumsi = predikat?.pengali ?? 0;

  const detailByKey = new Map<string, DetailItem>();
  for (const d of details) detailByKey.set(`${d.tahun}-${d.bulan}`, d);

  const pengaliById = new Map<string, number>(
    predikatOptions.map((p) => [p.id, p.pengali])
  );

  const aktualMap = new Map<string, number>();
  for (const r of akBulananData) aktualMap.set(`${r.tahun}-${r.bulan}`, r.akFinal);

  return hitungProyeksiMultiTahun({
    nilaiPakAwal,
    batasAtas,
    maxTahun: 12,
    tahunMulai,
    bulanMulai,
    akPerBulan: buildAkPerBulan({
      jenis,
      koefisienTahunan: koef,
      pengaliAsumsi,
      detailByKey,
      pengaliById,
      aktualByKey: aktualMap,
    }),
  });
}

export function SkenarioSimulasi({
  pegawaiId,
  koefisienTahunan,
  nilaiPakAwal,
  batasAtas,
  tahunSekarang,
  bulanSekarang,
  predikatOptions,
  akBulananData,
  periodes,
  savedScenarios: initialScenarios,
  namaBulan,
}: Props) {
  const router = useRouter();
  const [scenarios, setScenarios] = useState(initialScenarios);

  // Form state
  const [jenis, setJenis] = useState<JenisSkenario>("FIXED_PREDIKAT");
  const [predikatAsumsiId, setPredikatAsumsiId] = useState(
    predikatOptions[0]?.id ?? ""
  );
  const [tahunMulai, setTahunMulai] = useState(tahunSekarang);
  const [bulanMulai, setBulanMulai] = useState(bulanSekarang);
  const [namaSkenario, setNamaSkenario] = useState("");

  // Per-month detail rows for CUSTOM_BULANAN / MANUAL_AK (12 rows, one year)
  const [detailRows, setDetailRows] = useState<DetailItem[]>(
    Array.from({ length: 12 }, (_, i) => ({
      tahun: tahunSekarang,
      bulan: i + 1,
      predikatSkpId: null,
      akManual: null,
    }))
  );

  const [saveStatus, setSaveStatus] = useState<SubmitStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteLoadingId, setDeleteLoadingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Live client-side computation (pure fn — no network call needed)
  const hasil = useMemo<ProyeksiHasil | null>(() => {
    if (!koefisienTahunan || !nilaiPakAwal) return null;
    if (jenis !== "MANUAL_AK" && !predikatAsumsiId) return null;
    const useDetails =
      jenis === "CUSTOM_BULANAN" || jenis === "MANUAL_AK" ? detailRows : [];
    return komputasiLokal(
      jenis,
      tahunMulai,
      bulanMulai,
      predikatAsumsiId,
      predikatOptions,
      akBulananData,
      useDetails,
      koefisienTahunan,
      nilaiPakAwal,
      batasAtas
    );
  }, [
    jenis,
    tahunMulai,
    bulanMulai,
    predikatAsumsiId,
    predikatOptions,
    akBulananData,
    detailRows,
    koefisienTahunan,
    nilaiPakAwal,
    batasAtas,
  ]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveStatus("loading");
    setSaveError(null);
    try {
      const res = await fetch("/api/v1/skenario-proyeksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pegawaiId,
          nama: namaSkenario.trim(),
          jenis,
          tahunMulai,
          bulanMulai,
          predikatAsumsiId: predikatAsumsiId || null,
          details:
            jenis === "CUSTOM_BULANAN" || jenis === "MANUAL_AK"
              ? detailRows
              : [],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: SavedScenario;
        error?: string;
        details?: Array<{ message?: string }>;
      };
      if (!res.ok || json.success === false) {
        throw new Error(
          json.error ?? json.details?.[0]?.message ?? `Gagal (${res.status})`
        );
      }
      setSaveStatus("success");
      setNamaSkenario("");
      if (json.data) setScenarios((prev) => [json.data!, ...prev]);
      router.refresh();
    } catch (e) {
      setSaveStatus("error");
      setSaveError(e instanceof Error ? e.message : "Terjadi kesalahan");
    }
  }

  async function handleDelete(skenarioId: string): Promise<boolean> {
    setDeleteLoadingId(skenarioId);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/v1/skenario-proyeksi/${skenarioId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`Gagal (${res.status})`);
      setScenarios((prev) => prev.filter((s) => s.id !== skenarioId));
      router.refresh();
      return true;
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Terjadi kesalahan");
      return false;
    } finally {
      setDeleteLoadingId(null);
    }
  }

  const needsPredikat =
    jenis === "FIXED_PREDIKAT" ||
    jenis === "CUSTOM_BULANAN" ||
    jenis === "AKTUAL_PLUS_PROYEKSI";

  return (
    <div className="space-y-6">
      {/* ─── Parameter form ──────────────────────────────────────── */}
      <div className="rounded-md border p-4 space-y-4">
        <h3 className="text-sm font-semibold">Parameter Simulasi</h3>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <FormField label="Jenis Skenario" required>
            <SelectInput
              value={jenis}
              onChange={(e) => setJenis(e.target.value as JenisSkenario)}
            >
              {(
                Object.entries(JENIS_LABEL) as [JenisSkenario, string][]
              ).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <EventReveal show={needsPredikat} id="skenario-predikat">
            <FormField label="Predikat Asumsi" required>
              <SelectInput
                value={predikatAsumsiId}
                onChange={(e) => setPredikatAsumsiId(e.target.value)}
              >
                <option value="">— pilih —</option>
                {predikatOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </EventReveal>

          <FormField label="Mulai Tahun" required>
            <NumberInput
              min={2000}
              max={2100}
              value={tahunMulai}
              onChange={(e) => setTahunMulai(Number(e.target.value))}
            />
          </FormField>

          <FormField label="Mulai Bulan" required>
            <SelectInput
              value={String(bulanMulai)}
              onChange={(e) => setBulanMulai(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((b) => (
                <option key={b} value={b}>
                  {namaBulan[b]}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        {/* Per-month grid for CUSTOM_BULANAN / MANUAL_AK */}
        {(jenis === "CUSTOM_BULANAN" || jenis === "MANUAL_AK") && (
          <div className="overflow-x-auto">
            <p className="mb-2 text-xs text-muted-foreground">
              {jenis === "CUSTOM_BULANAN"
                ? "Predikat per bulan tahun pertama. Bulan tanpa pilihan → predikat asumsi."
                : "AK manual per bulan tahun pertama. Bulan tanpa nilai → 0 AK."}
            </p>
            <Table className="table-polished text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">Bulan</TableHead>
                  <TableHead>
                    {jenis === "CUSTOM_BULANAN" ? "Predikat" : "AK Manual"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detailRows.map((row, idx) => (
                  <TableRow key={row.bulan}>
                    <TableCell>{namaBulan[row.bulan]}</TableCell>
                    <TableCell>
                      {jenis === "CUSTOM_BULANAN" ? (
                        <SelectInput
                          value={row.predikatSkpId ?? ""}
                          onChange={(e) => {
                            const next = [...detailRows];
                            next[idx] = {
                              ...next[idx],
                              predikatSkpId: e.target.value || null,
                            };
                            setDetailRows(next);
                          }}
                        >
                          <option value="">— asumsi —</option>
                          {predikatOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nama}
                            </option>
                          ))}
                        </SelectInput>
                      ) : (
                        <NumberInput
                          step="0.001"
                          min={0}
                          value={row.akManual ?? ""}
                          placeholder="0"
                          onChange={(e) => {
                            const next = [...detailRows];
                            next[idx] = {
                              ...next[idx],
                              akManual:
                                e.target.value === ""
                                  ? null
                                  : Number(e.target.value),
                            };
                            setDetailRows(next);
                          }}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* ─── Hasil proyeksi ──────────────────────────────────────── */}
      {!koefisienTahunan || !nilaiPakAwal ? (
        <Alert variant="warning">
          <AlertTitle>Data belum lengkap.</AlertTitle>
          <AlertDescription>
            {!koefisienTahunan && <p>Jenjang jabatan pegawai belum diisi.</p>}
            {!nilaiPakAwal && <p>Penetapan PAK belum ada.</p>}
          </AlertDescription>
        </Alert>
      ) : hasil ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
            <div>
              <p className="text-xs text-muted-foreground">PAK Awal</p>
              <p className="font-medium">{nilaiPakAwal.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Batas Atas</p>
              <p className="font-medium">{batasAtas?.toFixed(2) ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Naik Pangkat</p>
              <p className="font-medium">
                {hasil.naik
                  ? `${namaBulan[hasil.naik.bulan]} ${hasil.naik.tahun}`
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Periode Usulan</p>
              <p className="font-medium">
                {(() => {
                  if (!hasil.naik) return "—";
                  const p = cariPeriodeUsulanTerdekat(hasil.naik, periodes);
                  return p ? `${namaBulan[p.bulan]} ${p.tahun}` : "—";
                })()}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Sisa AK</p>
              <p className="font-medium">
                {hasil.sisaAk != null ? hasil.sisaAk.toFixed(3) : "—"}
              </p>
            </div>
          </div>

          {hasil.naik && (
            <p className="text-sm text-muted-foreground">
              Total{" "}
              <span className="font-medium">{hasil.totalBulan} bulan</span> dari{" "}
              {namaBulan[bulanMulai]} {tahunMulai} hingga naik pangkat.
            </p>
          )}

          {/* Multi-year projection table (scrollable, max 60 rows) */}
          <div className="max-h-80 overflow-y-auto rounded-md border">
            <Table className="table-polished text-sm">
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead>Bulan</TableHead>
                  <TableHead>Tahun</TableHead>
                  <TableHead className="text-right">Nilai PAK</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {hasil.proyeksi.slice(0, 60).map((row) => {
                  const isNaik =
                    hasil.naik &&
                    row.tahun === hasil.naik.tahun &&
                    row.bulan === hasil.naik.bulan;
                  return (
                    <TableRow
                      key={`${row.tahun}-${row.bulan}`}
                      className={isNaik ? "bg-success/10" : ""}
                    >
                      <TableCell>
                        {namaBulan[row.bulan]}
                        {isNaik && (
                          <StatusBadge variant="approved" className="ml-2">
                            Naik pangkat
                          </StatusBadge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {row.tahun}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {row.nilaiPak.toFixed(3)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Pilih predikat asumsi untuk melihat proyeksi.
        </p>
      )}

      {/* ─── Simpan skenario ─────────────────────────────────────── */}
      <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
        <StatusBanner
          status={saveStatus}
          error={saveError}
          successMessage="Skenario tersimpan."
        />
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="flex-1">
            <FormField label="Nama Skenario (untuk menyimpan)">
              <TextInput
                value={namaSkenario}
                onChange={(e) => setNamaSkenario(e.target.value)}
                placeholder="mis. Skenario Baik 2026"
                maxLength={120}
              />
            </FormField>
          </div>
          <SubmitButton
            isSubmitting={saveStatus === "loading"}
            className="shrink-0"
            iconLeft={<Plus className="h-4 w-4" />}
          >
            Simpan Skenario
          </SubmitButton>
        </div>
      </form>

      {/* ─── Daftar skenario tersimpan ───────────────────────────── */}
      {scenarios.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Skenario Tersimpan</h3>
          <Table className="table-polished text-sm">
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Mulai</TableHead>
                <TableHead>Predikat Asumsi</TableHead>
                <TableHead className="text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {scenarios.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.nama}</TableCell>
                  <TableCell>
                    <StatusBadge variant="secondary">
                      {JENIS_LABEL[s.jenis]}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {namaBulan[s.bulanMulai]} {s.tahunMulai}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.predikatAsumsiNama ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <ConfirmDialog
                      showReason={false}
                      title={`Hapus skenario "${s.nama}"?`}
                      busy={deleteLoadingId === s.id}
                      error={deleteError}
                      onConfirm={() => handleDelete(s.id)}
                      trigger={
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          loading={deleteLoadingId === s.id}
                          className="h-auto p-0 text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
