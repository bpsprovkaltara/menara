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
 * Pengelolaan kepala satker, ditempatkan di header blok satker pada Peta
 * Jabatan — bukan sebagai aksi per baris formasi. Menandai slot dan menetapkan
 * kepala adalah tugas sekali per satker; menempelkannya di tiap baris berarti
 * puluhan tombol untuk pekerjaan yang jarang dilakukan.
 *
 * Panel ini juga tempat peringatan ketimpangan muncul: kepala satker yang
 * tercatat menentukan data apa yang bisa dilihat role KEPALA, jadi kalau ia
 * bukan lagi orang yang mengisi jabatan kepala, itu harus terlihat di tempat
 * admin bekerja — bukan hanya di halaman profil unit.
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
  formasiKepalaId: string | null;
  kepalaId: string | null;
  /** Nama kepala tercatat; `null` bila belum ditetapkan. */
  namaKepala: string | null;
  formasiOptions: KepalaSatkerFormasiOption[];
}) {
  const slot = formasiOptions.find((f) => f.id === formasiKepalaId) ?? null;
  const kepalaMengisiSlot =
    kepalaId !== null && (slot?.pengisi ?? []).some((p) => p.id === kepalaId);
  const drift = kepalaId !== null && slot !== null && !kepalaMengisiSlot;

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

      {slot === null ? (
        <StatusBadge variant="outline">Slot kepala belum ditandai</StatusBadge>
      ) : (
        <span className="text-xs text-muted-foreground">
          Slot: {slot.namaJabatan}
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
            formasiKepalaId={formasiKepalaId}
            kepalaId={kepalaId}
            formasiOptions={formasiOptions}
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
  formasiKepalaId,
  kepalaId,
  formasiOptions,
  onDone,
}: {
  satkerId: string;
  satkerNama: string;
  formasiKepalaId: string | null;
  kepalaId: string | null;
  formasiOptions: KepalaSatkerFormasiOption[];
  onDone: () => void;
}) {
  const [slotDipilih, setSlotDipilih] = useState(formasiKepalaId ?? KOSONG);
  const [pegawaiDipilih, setPegawaiDipilih] = useState(kepalaId ?? KOSONG);

  const slot = formasiOptions.find((f) => f.id === slotDipilih) ?? null;
  const pengisi = slot?.pengisi ?? [];
  const slotBerubah = slotDipilih !== (formasiKepalaId ?? KOSONG);

  const slotSubmit = useApiSubmit<{ formasiJabatanId: string | null }>({
    url: `/api/v1/unit-kerja/${satkerId}/slot-kepala`,
    method: "PUT",
  });
  const kepalaSubmit = useApiSubmit<{ pegawaiId: string | null }>({
    url: `/api/v1/unit-kerja/${satkerId}/kepala`,
    method: "PUT",
    refresh: true,
    onSuccess: onDone,
  });

  const busy = slotSubmit.status === "loading" || kepalaSubmit.status === "loading";
  const calonKepala = pengisi.find((p) => p.id === pegawaiDipilih) ?? null;

  async function simpan() {
    // Slot lebih dulu: penetapan kepala divalidasi terhadap slot yang
    // tersimpan, jadi urutan terbalik akan ditolak server. Kalau penulisan
    // slot gagal, berhenti — jangan lanjut menulis kepala di atas slot lama.
    if (slotBerubah) {
      const berhasil = await slotSubmit.submit({
        formasiJabatanId: slotDipilih === KOSONG ? null : slotDipilih,
      });
      if (!berhasil) return;
    }
    await kepalaSubmit.submit({
      pegawaiId: pegawaiDipilih === KOSONG ? null : pegawaiDipilih,
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void simpan();
      }}
      className="space-y-6"
    >
      <StatusBanner
        status={slotSubmit.status === "error" ? "error" : kepalaSubmit.status}
        error={slotSubmit.error ?? kepalaSubmit.error}
      />

      <FormField
        label="Formasi jabatan kepala satker"
        hint="Menentukan jabatan mana yang dianggap kepala satker ini. Jabatan yang hanya memimpin bagian di dalam satker — misalnya Kepala Subbagian Umum — jangan dipilih."
      >
        <SelectInput
          value={slotDipilih}
          onChange={(e) => {
            setSlotDipilih(e.target.value);
            setPegawaiDipilih(KOSONG);
          }}
        >
          <option value={KOSONG}>— Belum ditandai —</option>
          {formasiOptions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.namaJabatan}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField
        label="Kepala satker"
        hint={
          slot === null
            ? "Tandai formasi jabatan kepala lebih dulu."
            : pengisi.length === 0
              ? "Jabatan kepala ini belum ada pengisinya. Buat penugasannya lebih dulu dari halaman detail formasi."
              : "Hanya pegawai yang sedang mengisi jabatan kepala di atas yang dapat dipilih."
        }
      >
        <SelectInput
          value={pegawaiDipilih}
          disabled={slot === null || pengisi.length === 0}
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
        <SubmitButton isSubmitting={busy}>Simpan</SubmitButton>
      </div>
    </form>
  );
}
