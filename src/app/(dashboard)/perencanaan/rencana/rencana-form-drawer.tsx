"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { JenisRencana } from "@/generated/prisma/enums";
import { JENIS_RENCANA_LABELS } from "@/shared/constants";
import { FormField } from "@/components/forms/FormField";
import { NumberInput, SelectInput, DateInput, Textarea } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { Alert, AlertDescription, Button } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import Link from "next/link";

export type RencanaFormOptions = {
  pegawai: { id: string; nama: string; nip: string }[];
  formasi: { id: string; nama: string; satker: string }[];
};

type FormValues = {
  tahun: number;
  jenis: JenisRencana;
  pegawaiId: string;
  formasiJabatanId: string;
  jumlah: number;
  tanggalEfektif: string;
  catatan: string;
};

const EMPTY: FormValues = {
  tahun: new Date().getFullYear(),
  jenis: JenisRencana.PROMOSI,
  pegawaiId: "",
  formasiJabatanId: "",
  jumlah: 1,
  tanggalEfektif: "",
  catatan: "",
};

function buildPayload(v: FormValues) {
  const butuhPegawai = v.jenis !== JenisRencana.PEGAWAI_BARU;
  const butuhFormasi = v.jenis !== JenisRencana.KELUAR;
  return {
    tahun: v.tahun,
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
 * `KebutuhanPegawai` di tahun rencana. Reuse endpoint kebutuhan-pegawai yang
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
  onDone,
}: {
  options: RencanaFormOptions;
  initial?: Partial<FormValues>;
  onDone: () => void;
}) {
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { ...EMPTY, ...initial } });

  const jenis = watch("jenis");
  const formasiJabatanId = watch("formasiJabatanId");
  const tahun = watch("tahun");
  const butuhPegawai = jenis !== JenisRencana.PEGAWAI_BARU;
  const butuhFormasi = jenis !== JenisRencana.KELUAR;

  const kebutuhanBelumAda = useKebutuhanWarning(
    butuhFormasi ? formasiJabatanId : "",
    tahun,
    butuhFormasi
  );

  const { submit, status, error } = useApiSubmit<ReturnType<typeof buildPayload>>({
    url: "/api/v1/rencana-penugasan",
    method: "POST",
    refresh: true,
    onSuccess: onDone,
  });

  return (
    <form onSubmit={handleSubmit((v) => submit(buildPayload(v)))} className="space-y-6">
      <StatusBanner status={status} error={error} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Jenis Rencana" required error={errors.jenis?.message}>
          <SelectInput {...register("jenis", { required: true })}>
            {Object.entries(JENIS_RENCANA_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </SelectInput>
        </FormField>

        <FormField label="Tahun" required error={errors.tahun?.message}>
          <NumberInput
            {...register("tahun", { required: true, valueAsNumber: true })}
            min={2000}
            max={2100}
          />
        </FormField>
      </div>

      {butuhPegawai && (
        <FormField label="Pegawai" required error={errors.pegawaiId?.message}>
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
                Formasi ini belum berlaku di {tahun || "tahun ini"} — set kebutuhan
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
        hint="Opsional — hanya untuk mengurutkan dalam satu tahun."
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

export function RencanaFormDrawer({
  options,
  initial,
  trigger,
  title = "Tambah Rencana Penugasan",
  description = "Rencana promosi, mutasi, pengadaan pegawai baru, atau keluar. Field bertanda * wajib.",
}: {
  options: RencanaFormOptions;
  /** Prefill nilai form, mis. dari panel saran promosi. Pengguna tetap harus menekan simpan. */
  initial?: Partial<FormValues>;
  trigger?: ReactNode;
  title?: string;
  description?: string;
}) {
  return (
    <FormDrawer
      trigger={
        trigger ?? (
          <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
            Tambah Rencana
          </Button>
        )
      }
      title={title}
      description={description}
    >
      {(close: () => void): ReactNode => (
        <RencanaForm options={options} initial={initial} onDone={close} />
      )}
    </FormDrawer>
  );
}
