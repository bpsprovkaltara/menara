"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Plus } from "lucide-react";
import { JenisRencana } from "@/generated/prisma/enums";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
import { FormField } from "@/presentation/components/forms/FormField";
import { NumberInput, SelectInput, DateInput, Textarea } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { Alert, AlertDescription } from "@/presentation/components/ui/alert";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import Link from "next/link";

export type RencanaFormOptions = {
  pegawai: { id: string; nama: string; nip: string }[];
  formasi: { id: string; nama: string; satker: string }[];
};

/** Pegawai yang sudah pasti (mis. dari baris tabel pegawai) — form tidak menampilkan pilihan lain. */
export type LockedPegawai = { id: string; nama: string; nip: string };

type FormValues = {
  jenis: JenisRencana;
  pegawaiId: string;
  formasiJabatanId: string;
  jumlah: number;
  tanggalEfektif: string;
  catatan: string;
};

const EMPTY: FormValues = {
  jenis: JenisRencana.PROMOSI,
  pegawaiId: "",
  formasiJabatanId: "",
  jumlah: 1,
  tanggalEfektif: "",
  catatan: "",
};

function buildPayload(v: FormValues, periodeId: string) {
  const butuhPegawai = v.jenis !== JenisRencana.PEGAWAI_BARU;
  const butuhFormasi = v.jenis !== JenisRencana.KELUAR;
  return {
    periodeId,
    jenis: v.jenis,
    pegawaiId: butuhPegawai ? v.pegawaiId : null,
    formasiJabatanId: butuhFormasi ? v.formasiJabatanId : null,
    jumlah: v.jenis === JenisRencana.PEGAWAI_BARU ? v.jumlah : 1,
    tanggalEfektif: v.tanggalEfektif || null,
    catatan: v.catatan.trim() || null,
  };
}

/**
 * Cek ringan (bukan blocker) apakah formasi tujuan sudah punya baris
 * `KebutuhanPegawai` di tahun periode. Reuse endpoint kebutuhan-pegawai yang
 * sudah ada — tidak perlu endpoint baru untuk sekadar existence-check.
 */
function useKebutuhanWarning(formasiJabatanId: string, tahun: number, aktif: boolean) {
  const [belumAda, setBelumAda] = useState(false);

  useEffect(() => {
    // ponytail: tidak reset state di sini (react-hooks/set-state-in-effect) —
    // pemanggil hanya merender peringatan saat `aktif` true, jadi state basi
    // saat precondition gagal tidak pernah terlihat.
    if (!aktif || !formasiJabatanId || !tahun) return;
    let cancelled = false;
    fetch(
      `/api/v1/kebutuhan-pegawai?formasiJabatanId=${formasiJabatanId}&tahun=${tahun}&limit=1`
    )
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) setBelumAda(Array.isArray(json?.data) && json.data.length === 0);
      })
      .catch(() => {
        if (!cancelled) setBelumAda(false);
      });
    return () => {
      cancelled = true;
    };
  }, [formasiJabatanId, tahun, aktif]);

  return belumAda;
}

function RencanaForm({
  options,
  initial,
  lockedPegawai,
  periodeId,
  tahunPeriode,
  onDone,
}: {
  options: RencanaFormOptions;
  initial?: Partial<FormValues>;
  lockedPegawai?: LockedPegawai;
  periodeId: string;
  tahunPeriode: number;
  onDone: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      ...EMPTY,
      ...(lockedPegawai && { pegawaiId: lockedPegawai.id }),
      ...initial,
    },
  });

  const jenis = useWatch({ control, name: "jenis" });
  const formasiJabatanId = useWatch({ control, name: "formasiJabatanId" });
  const butuhPegawai = jenis !== JenisRencana.PEGAWAI_BARU;
  const butuhFormasi = jenis !== JenisRencana.KELUAR;

  const kebutuhanBelumAda = useKebutuhanWarning(
    butuhFormasi ? formasiJabatanId : "",
    tahunPeriode,
    butuhFormasi
  );

  const { submit, status, error } = useApiSubmit<ReturnType<typeof buildPayload>>({
    url: "/api/v1/rencana-penugasan",
    method: "POST",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form
      onSubmit={handleSubmit((v) => submit(buildPayload(v, periodeId)))}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />

      <FormField label="Jenis Rencana" required error={errors.jenis?.message}>
        <SelectInput {...register("jenis", { required: true })} disabled={!!lockedPegawai}>
          {Object.entries(JENIS_RENCANA_LABELS)
            .filter(([key]) => !lockedPegawai || key !== JenisRencana.PEGAWAI_BARU)
            .map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
        </SelectInput>
      </FormField>

      {butuhPegawai && (
        <FormField label="Pegawai" required error={errors.pegawaiId?.message}>
          {lockedPegawai ? (
            <>
              <input type="hidden" {...register("pegawaiId")} />
              <div className="rounded-lg border border-border-subtle bg-surface-sunken px-3 py-2 text-sm">
                <span className="font-medium text-foreground">{lockedPegawai.nama}</span>
                <span className="ml-2 text-muted-foreground">{lockedPegawai.nip}</span>
              </div>
            </>
          ) : (
            <SelectInput {...register("pegawaiId", { required: butuhPegawai })} defaultValue="">
              <option value="" disabled>
                Pilih pegawai…
              </option>
              {options.pegawai.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama} — {p.nip}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}

      {butuhFormasi && (
        <FormField label="Formasi Jabatan" required error={errors.formasiJabatanId?.message}>
          <SelectInput
            {...register("formasiJabatanId", { required: butuhFormasi })}
            defaultValue=""
          >
            <option value="" disabled>
              Pilih formasi…
            </option>
            {options.formasi.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nama} — {f.satker}
              </option>
            ))}
          </SelectInput>
          {kebutuhanBelumAda && (
            <Alert variant="warning" className="mt-2">
              <AlertDescription>
                Formasi ini belum berlaku di {tahunPeriode} — set kebutuhan
                dulu di{" "}
                <Link
                  href={`/perencanaan/formasi/${formasiJabatanId}/kebutuhan`}
                  className="font-medium underline"
                >
                  halaman kebutuhan formasi
                </Link>
                .
              </AlertDescription>
            </Alert>
          )}
        </FormField>
      )}

      {jenis === JenisRencana.PEGAWAI_BARU && (
        <FormField
          label="Jumlah"
          required
          error={errors.jumlah?.message}
          hint="Jumlah pegawai baru yang direncanakan untuk formasi ini."
        >
          <NumberInput {...register("jumlah", { valueAsNumber: true })} min={1} />
        </FormField>
      )}

      <FormField
        label="Tanggal Efektif"
        error={errors.tanggalEfektif?.message}
        hint="Opsional — hanya untuk mengurutkan dalam satu periode."
      >
        <DateInput {...register("tanggalEfektif")} />
      </FormField>

      <FormField label="Catatan" error={errors.catatan?.message}>
        <Textarea {...register("catatan")} rows={3} />
      </FormField>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={status === "loading"}>
          Simpan Rencana
        </SubmitButton>
      </div>
    </form>
  );
}

export function RencanaFormSheet({
  options,
  initial,
  lockedPegawai,
  periodeId,
  tahunPeriode,
  trigger,
  open,
  onOpenChange,
  title = "Tambah Rencana Penugasan",
  description = "Rencana promosi, mutasi, pengadaan pegawai baru, atau keluar. Field bertanda * wajib.",
}: {
  options: RencanaFormOptions;
  /** Prefill nilai form, mis. dari panel saran promosi. Pengguna tetap harus menekan simpan. */
  initial?: Partial<FormValues>;
  /** Pegawai sudah pasti (mis. dari baris tabel) — field pilih pegawai diganti teks statis. */
  lockedPegawai?: LockedPegawai;
  periodeId: string;
  tahunPeriode: number;
  trigger?: ReactNode;
  /** Mode controlled — lewati keduanya untuk tetap uncontrolled (trigger bawaan/custom
   * membuka drawer sendiri). Dipakai saat trigger perlu komposisi lain (mis. dibungkus
   * Tooltip) yang tidak kompatibel dengan `SheetTrigger asChild` di `FormSheet`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: string;
  description?: string;
}) {
  const isControlled = open !== undefined;
  return (
    <FormSheet
      trigger={
        isControlled
          ? trigger
          : (trigger ?? (
              <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
                Buat Rencana
              </Button>
            ))
      }
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
    >
      {(close: () => void): ReactNode => (
        <RencanaForm
          options={options}
          initial={initial}
          lockedPegawai={lockedPegawai}
          periodeId={periodeId}
          tahunPeriode={tahunPeriode}
          onDone={close}
        />
      )}
    </FormSheet>
  );
}
