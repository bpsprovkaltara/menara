"use client";

import { useState } from "react";
import { AlertTriangle, Crown } from "lucide-react";
import { Button, StatusBadge } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { FormField } from "@/components/forms/FormField";
import { SelectInput } from "@/components/forms/inputs";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { useApiSubmit } from "@/components/forms/useApiSubmit";

export type KepalaSatkerFormasiOption = {
  id: string;
  namaJabatan: string;
  pengisi: Array<{ id: string; namaLengkap: string }>;
};

const KOSONG = "";

/**
 * Pengelolaan kepala satker di header blok satker pada Peta Jabatan.
 *
 * Kursi kepala satker tidak lagi ditandai per satker — ia diturunkan dari
 * jabatan berflag `kepalaSatker` di katalog. Panel ini hanya menetapkan
 * ORANG yang menduduki kursi itu sebagai kepala tercatat (`kepala_id`), aksi
 * yang menentukan data apa yang bisa dilihat role KEPALA dan dicatat di audit
 * log.
 *
 * Panel ini juga tempat peringatan ketimpangan muncul: kalau kepala tercatat
 * bukan lagi pengisi kursi kepala, itu harus terlihat di tempat admin bekerja.
 */
export function KepalaSatkerPanel({
  satkerId,
  satkerNama,
  formasiKepalaId,
  kepalaId,
  namaKepala,
  formasiOptions,
}: {
  satkerId: string;
  satkerNama: string;
  /** Id kursi kepala satker — turunan dari katalog; `null` bila belum ada. */
  formasiKepalaId: string | null;
  kepalaId: string | null;
  /** Nama kepala tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  formasiOptions: KepalaSatkerFormasiOption[];
}) {
  const kursiKepala =
    formasiOptions.find((f) => f.id === formasiKepalaId) ?? null;
  const kepalaMengisiKursi =
    kepalaId !== null &&
    (kursiKepala?.pengisi ?? []).some((p) => p.id === kepalaId);
  const drift = kepalaId !== null && kursiKepala !== null && !kepalaMengisiKursi;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <Crown className="h-4 w-4" aria-hidden />
        Kepala satker:
        {namaKepala ? (
          <span className="font-medium text-content-primary">{namaKepala}</span>
        ) : (
          <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>
        )}
      </span>

      {kursiKepala === null ? (
        <StatusBadge variant="outline">
          Belum ada formasi jabatan kepala di satker ini
        </StatusBadge>
      ) : (
        <span className="text-xs text-muted-foreground">
          Jabatan kepala: {kursiKepala.namaJabatan}
        </span>
      )}

      {drift && (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-warning"
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          Kepala tercatat bukan pengisi jabatan kepala saat ini
        </span>
      )}

      <FormDrawer
        trigger={
          <Button variant="outline" size="sm">
            Kelola Kepala Satker
          </Button>
        }
        title={`Kepala Satker — ${satkerNama}`}
        description="Kepala satker menentukan data apa yang dapat dilihat role KEPALA untuk satker ini."
      >
        {(close) => (
          <KepalaSatkerForm
            satkerId={satkerId}
            satkerNama={satkerNama}
            kursiKepala={kursiKepala}
            kepalaId={kepalaId}
            onDone={close}
          />
        )}
      </FormDrawer>
    </div>
  );
}

function KepalaSatkerForm({
  satkerId,
  satkerNama,
  kursiKepala,
  kepalaId,
  onDone,
}: {
  satkerId: string;
  satkerNama: string;
  kursiKepala: KepalaSatkerFormasiOption | null;
  kepalaId: string | null;
  onDone: () => void;
}) {
  const [pegawaiDipilih, setPegawaiDipilih] = useState(kepalaId ?? KOSONG);

  const pengisi = kursiKepala?.pengisi ?? [];

  const kepalaSubmit = useApiSubmit<{ pegawaiId: string | null }>({
    url: `/api/v1/unit-kerja/${satkerId}/kepala`,
    method: "PUT",
    refresh: true,
    onSuccess: onDone,
  });

  const calonKepala = pengisi.find((p) => p.id === pegawaiDipilih) ?? null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void kepalaSubmit.submit({
          pegawaiId: pegawaiDipilih === KOSONG ? null : pegawaiDipilih,
        });
      }}
      className="space-y-6"
    >
      <StatusBanner status={kepalaSubmit.status} error={kepalaSubmit.error} />

      <FormField
        label="Kepala satker"
        hint={
          kursiKepala === null
            ? "Satker ini belum punya formasi jabatan kepala. Tambahkan formasinya lebih dulu dari Peta Jabatan."
            : pengisi.length === 0
              ? "Jabatan kepala ini belum ada pengisinya. Buat penugasannya lebih dulu dari halaman detail formasi."
              : "Hanya pegawai yang sedang mengisi jabatan kepala satker yang dapat dipilih."
        }
      >
        <SelectInput
          value={pegawaiDipilih}
          disabled={kursiKepala === null || pengisi.length === 0}
          onChange={(e) => setPegawaiDipilih(e.target.value)}
        >
          <option value={KOSONG}>— Belum ditetapkan —</option>
          {pengisi.map((p) => (
            <option key={p.id} value={p.id}>
              {p.namaLengkap}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <p className="text-xs text-muted-foreground">
        {calonKepala
          ? `${calonKepala.namaLengkap} akan dapat melihat seluruh data ${satkerNama}.`
          : `Kepala satker ${satkerNama} akan dikosongkan; akses dashboard KEPALA untuk satker ini dicabut.`}
      </p>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={kepalaSubmit.status === "loading"}>
          Simpan
        </SubmitButton>
      </div>
    </form>
  );
}
