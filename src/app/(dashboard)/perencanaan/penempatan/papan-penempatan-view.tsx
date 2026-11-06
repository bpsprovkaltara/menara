"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Users } from "lucide-react";
import { Button } from "@/presentation/components/ui/button";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { SelectInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import type { PapanPenempatanResult } from "@/core/use-cases/penugasan-jabatan/PapanPenempatan";

type Pilihan = Record<string, string>;

export function PapanPenempatanView({
  papan,
}: {
  papan: PapanPenempatanResult;
}) {
  const [pilihan, setPilihan] = useState<Pilihan>({});

  const { submit, status, error } = useApiSubmit<{
    satkerId: string;
    baris: Array<{ pegawaiId: string; formasiJabatanId: string }>;
  }>({
    url: "/api/v1/penugasan-jabatan/batch",
    method: "POST",
    refresh: true,
    onSuccess: () => setPilihan({}),
  });

  const terpilih = useMemo(
    () =>
      Object.entries(pilihan)
        .filter(([, formasiJabatanId]) => Boolean(formasiJabatanId))
        .map(([pegawaiId, formasiJabatanId]) => ({ pegawaiId, formasiJabatanId })),
    [pilihan]
  );

  // Sisa kursi dihitung dari keadaan tersimpan DITAMBAH yang sedang dipilih,
  // supaya operator tidak menaruh dua orang di kursi yang cuma butuh satu
  // lalu baru tahu saat menyimpan.
  const sisaKursi = useMemo(() => {
    const sisa = new Map<string, number>();
    for (const kursi of papan.kursi) {
      sisa.set(
        kursi.formasiJabatanId,
        Math.max(kursi.kebutuhan, kursi.pengisi.length) - kursi.pengisi.length
      );
    }
    for (const row of terpilih) {
      sisa.set(row.formasiJabatanId, (sisa.get(row.formasiJabatanId) ?? 0) - 1);
    }
    return sisa;
  }, [papan.kursi, terpilih]);

  const kelebihan = [...sisaKursi.entries()].filter(([, sisa]) => sisa < 0);

  return (
    <div className="space-y-6">
      <StatusBanner
        status={status}
        error={error}
        successMessage="Penempatan tersimpan."
      />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-content-primary">
          <Users className="h-4 w-4" aria-hidden />
          Belum ditempatkan ({papan.belumDitempatkan.length})
        </h2>

        {papan.belumDitempatkan.length === 0 ? (
          <p className="rounded-lg border border-border-subtle bg-card p-4 text-sm text-content-secondary">
            Semua pegawai aktif di satker ini sudah punya penugasan.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-card">
            {papan.belumDitempatkan.map((orang) => {
              const cocok = new Set(orang.formasiCocok);
              return (
                <li
                  key={orang.pegawaiId}
                  className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-content-primary">
                      {orang.namaLengkap}
                    </div>
                    <div className="text-xs text-content-secondary">
                      {orang.jabatanSumber}
                      {!orang.jabatanId && (
                        <StatusBadge variant="outline" className="ml-2">
                          jabatan belum dikenali
                        </StatusBadge>
                      )}
                    </div>
                  </div>

                  <label className="flex items-center gap-2 sm:w-96">
                    <span className="sr-only">
                      Formasi untuk {orang.namaLengkap}
                    </span>
                    <SelectInput
                      value={pilihan[orang.pegawaiId] ?? ""}
                      onChange={(e) =>
                        setPilihan((kini) => ({
                          ...kini,
                          [orang.pegawaiId]: e.target.value,
                        }))
                      }
                    >
                      <option value="">— Belum ditempatkan —</option>
                      {papan.kursi.map((kursi) => {
                        const sisa = sisaKursi.get(kursi.formasiJabatanId) ?? 0;
                        return (
                          <option
                            key={kursi.formasiJabatanId}
                            value={kursi.formasiJabatanId}
                          >
                            {cocok.has(kursi.formasiJabatanId) ? "★ " : ""}
                            {kursi.namaJabatan} ({kursi.pengisi.length}/
                            {kursi.kebutuhan})
                            {sisa < 0 ? " — melebihi kebutuhan" : ""}
                          </option>
                        );
                      })}
                    </SelectInput>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {kelebihan.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-border-subtle bg-surface-sunken p-3 text-sm text-content-secondary">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Ada {kelebihan.length} formasi yang akan terisi melebihi kebutuhannya.
          Ini diperbolehkan — angka selisih ABK akan ikut bergeser — tapi
          sebaiknya disengaja.
        </p>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-sm text-content-secondary">
          {terpilih.length === 0
            ? "Belum ada yang dipilih."
            : `${terpilih.length} pegawai akan ditempatkan. Disimpan sekaligus — kalau satu baris gagal, tidak ada yang tersimpan.`}
        </p>
        <Button
          type="button"
          disabled={terpilih.length === 0 || status === "loading"}
          iconLeft={<Check className="h-4 w-4" />}
          onClick={() => submit({ satkerId: papan.satker.id, baris: terpilih })}
        >
          Simpan Penempatan
        </Button>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-content-primary">
          Kursi di satker ini
        </h2>
        <div className="overflow-x-auto rounded-lg border border-border-subtle bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border-subtle text-left text-content-secondary">
              <tr>
                <th scope="col" className="p-3 font-medium">Jabatan</th>
                <th scope="col" className="p-3 text-right font-medium">Terisi</th>
                <th scope="col" className="p-3 font-medium">Pengisi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {papan.kursi.map((kursi) => (
                <tr key={kursi.formasiJabatanId}>
                  <td className="p-3 align-top text-content-primary">
                    {kursi.namaJabatan}
                  </td>
                  <td className="p-3 text-right align-top tabular-nums">
                    {kursi.pengisi.length}/{kursi.kebutuhan}
                  </td>
                  <td className="p-3 align-top text-content-secondary">
                    {kursi.pengisi.length === 0
                      ? "—"
                      : kursi.pengisi
                          .map((orang) => orang.namaLengkap)
                          .join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
