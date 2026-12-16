"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import {
  ConfirmDialog,
} from "@/presentation/components/ui/confirm-action-dialog";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { StatusBadge } from "@/presentation/components/ui/status-badge";
import { FormField } from "@/presentation/components/forms/FormField";
import { SelectInput, TextInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import {
  LABEL_ALASAN_KEPALA,
  type AlasanKepalaTidakLayak,
} from "@/core/services/kelayakan-kepala";
import {
  susunPayloadJabatanKepala,
  type HasilPayloadJabatanKepala,
  type PayloadJabatanKepala,
} from "./payload-jabatan-kepala";

const KOSONG = "";

/**
 * Pengelolaan jabatan kepala dan kepala unit di halaman detail Unit Kerja.
 * Dua aksi terpisah karena menentukan hal berbeda: jabatan kepala (dan
 * wilayah SIMPEG) adalah atribut unit yang jarang berubah, sedangkan kepala
 * unit menentukan scope akses role KEPALA dan tercatat di audit log.
 */
export function KepalaUnitPanel({
  unitId,
  unitNama,
  wilayah,
  kepalaId,
  namaKepala,
  jabatanKepalaId,
  namaJabatanKepala,
  kotaPenetapan,
  calonKepala,
  alasanDrift,
  opsiJabatanKepala,
}: {
  unitId: string;
  unitNama: string;
  wilayah: string | null;
  kepalaId: string | null;
  namaKepala: string | null;
  jabatanKepalaId: string | null;
  namaJabatanKepala: string | null;
  kotaPenetapan: string | null;
  calonKepala: Array<{ id: string; namaLengkap: string }>;
  alasanDrift: AlasanKepalaTidakLayak[];
  opsiJabatanKepala: Array<{ id: string; nama: string }>;
}) {
  return (
    <div className="space-y-4">
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Kepala unit</dt>
          <dd className="mt-1 text-sm font-medium text-content-primary">
            {namaKepala ?? <StatusBadge variant="outline">Belum ditetapkan</StatusBadge>}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Jabatan kepala</dt>
          <dd className="mt-1 text-sm text-content-primary">
            {namaJabatanKepala ?? <StatusBadge variant="outline">Belum ditentukan</StatusBadge>}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Kota penetapan</dt>
          <dd className="mt-1 text-sm text-content-primary">
            {kotaPenetapan ?? <StatusBadge variant="outline">Belum diisi</StatusBadge>}
          </dd>
        </div>
      </dl>

      {alasanDrift.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          <AlertDescription>
            Kepala tercatat tidak lagi memenuhi syarat:{" "}
            {alasanDrift.map((a) => LABEL_ALASAN_KEPALA[a]).join("; ")}. Selama
            belum diperbarui, akses data unit ini masih mengikuti kepala tercatat.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        <FormSheet
          trigger={<Button variant="outline" size="sm">Wilayah & Jabatan Kepala</Button>}
          title={`Wilayah & Jabatan Kepala — ${unitNama}`}
          description="Jabatan resmi yang harus dipegang kepala unit ini (Peraturan BPS 5/2023 Pasal 24–25)."
        >
          {(close) => (
            <JabatanKepalaForm
              unitId={unitId}
              wilayah={wilayah}
              jabatanKepalaId={jabatanKepalaId}
              kotaPenetapan={kotaPenetapan}
              opsi={opsiJabatanKepala}
              onDone={close}
            />
          )}
        </FormSheet>
        <FormSheet
          trigger={<Button variant="outline" size="sm">Kelola Kepala Unit</Button>}
          title={`Kepala Unit — ${unitNama}`}
          description="Kepala unit menentukan data apa yang dapat dilihat role KEPALA untuk unit ini."
        >
          {(close) => (
            <KepalaForm
              unitId={unitId}
              unitNama={unitNama}
              kepalaId={kepalaId}
              namaKepala={namaKepala}
              adaJabatanKepala={jabatanKepalaId !== null}
              calon={calonKepala}
              onDone={close}
            />
          )}
        </FormSheet>
      </div>
    </div>
  );
}

function JabatanKepalaForm({
  unitId,
  wilayah,
  jabatanKepalaId,
  kotaPenetapan,
  opsi,
  onDone,
}: {
  unitId: string;
  wilayah: string | null;
  jabatanKepalaId: string | null;
  kotaPenetapan: string | null;
  opsi: Array<{ id: string; nama: string }>;
  onDone: () => void;
}) {
  const [wilayahIsian, setWilayahIsian] = useState(wilayah ?? "");
  const [dipilih, setDipilih] = useState(jabatanKepalaId ?? KOSONG);
  const [kota, setKota] = useState(kotaPenetapan ?? "");
  // Pengosongan ditolak boundary (ADR 0014: unit selalu satker bermetadata
  // lengkap), jadi dihentikan di sini agar pesannya tampil di isiannya.
  const [galat, setGalat] = useState<Extract<HasilPayloadJabatanKepala, { ok: false }> | null>(null);
  const submit = useApiSubmit<PayloadJabatanKepala>({
    url: `/api/v1/unit-kerja/${unitId}`,
    method: "PATCH",
    refresh: true,
    onSuccess: onDone,
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const hasil = susunPayloadJabatanKepala(wilayahIsian, dipilih, kota);
        if (!hasil.ok) {
          setGalat(hasil);
          return;
        }
        setGalat(null);
        void submit.submit(hasil.payload);
      }}
      className="space-y-6"
    >
      <StatusBanner status={submit.status} error={submit.error} />
      <FormField
        label="Wilayah (SIMPEG)"
        required
        error={galat?.field === "wilayah" ? galat.pesan : undefined}
        hint="Tulis persis seperti kolom Wilayah pada daftar pegawai SIMPEG, mis. “Kab. Nunukan”. Bersama Kode.Org menjadi kunci impor."
      >
        <TextInput value={wilayahIsian} onChange={(e) => setWilayahIsian(e.target.value)} />
      </FormField>
      <FormField
        label="Jabatan kepala"
        required
        error={galat?.field === "jabatanKepala" ? galat.pesan : undefined}
        hint="Hanya jabatan aktif yang ditandai pimpinan unit di katalog."
      >
        <SelectInput value={dipilih} onChange={(e) => setDipilih(e.target.value)}>
          <option value={KOSONG}>— Pilih jabatan kepala —</option>
          {opsi.map((j) => (
            <option key={j.id} value={j.id}>{j.nama}</option>
          ))}
        </SelectInput>
      </FormField>
      <FormField label="Kota penetapan" hint="Dipakai pada tempat penetapan surat tugas, mis. “Tanjung Selor”.">
        <TextInput maxLength={100} value={kota} onChange={(e) => setKota(e.target.value)} />
      </FormField>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={submit.status === "loading"}>Simpan</SubmitButton>
      </div>
    </form>
  );
}

function KepalaForm({
  unitId,
  unitNama,
  kepalaId,
  namaKepala,
  adaJabatanKepala,
  calon,
  onDone,
}: {
  unitId: string;
  unitNama: string;
  kepalaId: string | null;
  namaKepala: string | null;
  adaJabatanKepala: boolean;
  calon: Array<{ id: string; namaLengkap: string }>;
  onDone: () => void;
}) {
  const kepalaMasihCalon = kepalaId !== null && calon.some((c) => c.id === kepalaId);
  // Seed dari opsi yang ada: bila kepala tercatat tidak lagi layak, state jatuh
  // ke "— Belum ditetapkan —", yang bila disimpan mencabut kepala tercatat.
  const [dipilih, setDipilih] = useState(kepalaMasihCalon ? kepalaId! : KOSONG);
  const submit = useApiSubmit<{ pegawaiId: string | null }>({
    url: `/api/v1/unit-kerja/${unitId}/kepala`,
    method: "PUT",
    refresh: true,
    onSuccess: onDone,
  });
  const calonTerpilih = calon.find((c) => c.id === dipilih) ?? null;
  // Menyimpan pilihan kosong berarti mencabut, hanya bila unit ini memang
  // sedang punya kepala tercatat (termasuk kepala yang sedang drift — pilihan
  // awal select sudah jatuh ke kosong untuk kasus itu). Simpan tanpa memilih
  // siapa pun pada unit yang memang belum berkepala bukan pencabutan, jadi
  // tidak perlu dikonfirmasi.
  const akanMencabut = dipilih === KOSONG && kepalaId !== null;
  const [konfirmasiCabutTerbuka, setKonfirmasiCabutTerbuka] = useState(false);

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (akanMencabut) {
            setKonfirmasiCabutTerbuka(true);
            return;
          }
          void submit.submit({ pegawaiId: dipilih === KOSONG ? null : dipilih });
        }}
        className="space-y-6"
      >
        <StatusBanner status={submit.status} error={submit.error} />
        <FormField
          label="Kepala unit"
          hint={
            !adaJabatanKepala
              ? "Tentukan jabatan kepala unit ini lebih dulu."
              : calon.length === 0
                ? "Belum ada pegawai aktif di unit ini yang jabatan resminya jabatan kepala unit."
                : "Hanya pegawai aktif yang terdaftar di unit ini dan jabatan resminya jabatan kepala unit."
          }
        >
          <SelectInput
            value={dipilih}
            disabled={kepalaId === null && calon.length === 0}
            onChange={(e) => setDipilih(e.target.value)}
          >
            <option value={KOSONG}>— Belum ditetapkan —</option>
            {kepalaId !== null && !kepalaMasihCalon && (
              <option value={kepalaId} disabled>
                {namaKepala ?? "Kepala tercatat"} (tidak lagi memenuhi syarat)
              </option>
            )}
            {calon.map((c) => (
              <option key={c.id} value={c.id}>{c.namaLengkap}</option>
            ))}
          </SelectInput>
        </FormField>
        <p className="text-xs text-muted-foreground">
          {calonTerpilih
            ? `${calonTerpilih.namaLengkap} akan dapat melihat data ${unitNama} beserta unit di bawahnya.`
            : `Kepala ${unitNama} akan dikosongkan; akses KEPALA untuk unit ini dicabut.`}
        </p>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <SubmitButton isSubmitting={submit.status === "loading"}>Simpan</SubmitButton>
        </div>
      </form>

      <ConfirmDialog
        variant="destructive"
        showReason={false}
        open={konfirmasiCabutTerbuka}
        onOpenChange={setKonfirmasiCabutTerbuka}
        title={`Cabut kepala ${unitNama}?`}
        description={
          <>
            {namaKepala ? (
              <>
                <strong className="text-content-primary">{namaKepala}</strong>{" "}
                akan dicabut sebagai kepala <strong className="text-content-primary">{unitNama}</strong>.
              </>
            ) : (
              <>
                Kepala <strong className="text-content-primary">{unitNama}</strong> yang tercatat saat ini akan dicabut.
              </>
            )}{" "}
            Setelah ini, orang tersebut tidak lagi bisa membuka menu KEPALA untuk
            unit ini.
          </>
        }
        confirmLabel="Cabut kepala"
        busyLabel="Mencabut…"
        busy={submit.status === "loading"}
        error={submit.error}
        onConfirm={async () =>
          (await submit.submit({ pegawaiId: null })) ? undefined : false
        }
      />
    </>
  );
}
