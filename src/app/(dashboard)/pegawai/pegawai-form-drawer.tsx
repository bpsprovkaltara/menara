"use client";

import { useEffect, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Skeleton } from "@bpsprovkaltara/design-system";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput, DateInput } from "@/components/forms/inputs";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormDrawer } from "@/components/ui/form-drawer";
import {
  JENIS_JABATAN_LABELS,
  JENIS_KELAMIN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
  STATUS_LABELS,
} from "@/shared/constants";
import { useState } from "react";

/** Serializable option lists passed from the server list page. */
export type PegawaiFormOptions = {
  unitKerja: { id: string; nama: string }[];
  jenjang: { id: string; nama: string }[];
  golongan: { kode: string }[];
};

type PegawaiFormValues = {
  namaLengkap: string;
  nip: string;
  email: string;
  nomorHp: string;
  jenisKelamin: string;
  unitKerjaId: string;
  jabatan: string;
  jenisJabatan: string;
  jenjangJabatanId: string;
  golongan: string;
  statusKepegawaian: string;
  status: string;
  tanggalMasuk: string;
};

const EMPTY: PegawaiFormValues = {
  namaLengkap: "",
  nip: "",
  email: "",
  nomorHp: "",
  jenisKelamin: "",
  unitKerjaId: "",
  jabatan: "",
  jenisJabatan: "",
  jenjangJabatanId: "",
  golongan: "",
  statusKepegawaian: "",
  status: "AKTIF",
  tanggalMasuk: "",
};

const toDateValue = (v: unknown): string =>
  typeof v === "string" && v.length >= 10 ? v.slice(0, 10) : "";

function buildPayload(v: PegawaiFormValues, isEdit: boolean) {
  const base = {
    namaLengkap: v.namaLengkap,
    email: v.email,
    nomorHp: v.nomorHp || null,
    jenisKelamin: v.jenisKelamin || null,
    unitKerjaId: v.unitKerjaId,
    jabatan: v.jabatan,
    jenisJabatan: v.jenisJabatan,
    jenjangJabatanId: v.jenjangJabatanId || null,
    golongan: v.golongan,
    statusKepegawaian: v.statusKepegawaian || null,
    status: v.status || undefined,
    tanggalMasuk: v.tanggalMasuk,
  };
  // `nip` is immutable — only sent on create (updatePegawaiSchema omits it).
  return isEdit ? base : { ...base, nip: v.nip };
}

function PegawaiForm({
  mode,
  pegawaiId,
  options,
  onDone,
}: {
  mode: "create" | "edit";
  pegawaiId?: string;
  options: PegawaiFormOptions;
  onDone: () => void;
}) {
  const isEdit = mode === "edit";
  const [loading, setLoading] = useState(isEdit);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PegawaiFormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<
    ReturnType<typeof buildPayload>
  >({
    url: isEdit ? `/api/v1/pegawai/${pegawaiId}` : "/api/v1/pegawai",
    method: isEdit ? "PATCH" : "POST",
    refresh: true,
    onSuccess: onDone,
  });

  // Edit mode: lazy-load the full record when the drawer opens.
  useEffect(() => {
    if (!isEdit || !pegawaiId) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/v1/pegawai/${pegawaiId}`);
        const json = (await res.json()) as { data?: Record<string, unknown> };
        if (!active || !json.data) return;
        const d = json.data;
        reset({
          namaLengkap: String(d.namaLengkap ?? ""),
          nip: String(d.nip ?? ""),
          email: String(d.email ?? ""),
          nomorHp: d.nomorHp ? String(d.nomorHp) : "",
          jenisKelamin: d.jenisKelamin ? String(d.jenisKelamin) : "",
          unitKerjaId: String(d.unitKerjaId ?? ""),
          jabatan: String(d.jabatan ?? ""),
          jenisJabatan: String(d.jenisJabatan ?? ""),
          jenjangJabatanId: d.jenjangJabatanId ? String(d.jenjangJabatanId) : "",
          golongan: String(d.golongan ?? ""),
          statusKepegawaian: d.statusKepegawaian
            ? String(d.statusKepegawaian)
            : "",
          status: String(d.status ?? "AKTIF"),
          tanggalMasuk: toDateValue(d.tanggalMasuk),
        });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isEdit, pegawaiId, reset]);

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit((v) => submit(buildPayload(v, isEdit)))}
      className="space-y-6"
    >
      <StatusBanner status={status} error={error} />

      <section className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Identitas
        </h3>
        <FormField label="Nama Lengkap" required error={errors.namaLengkap?.message}>
          <TextInput {...register("namaLengkap", { required: "Wajib diisi" })} />
        </FormField>
        <FormField label="NIP" required={!isEdit} error={errors.nip?.message}>
          <TextInput
            {...register("nip", isEdit ? {} : { required: "Wajib diisi" })}
            disabled={isEdit}
          />
        </FormField>
        <FormField label="Email" required error={errors.email?.message}>
          <TextInput type="email" {...register("email", { required: "Wajib diisi" })} />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Nomor HP">
            <TextInput {...register("nomorHp")} />
          </FormField>
          <FormField label="Jenis Kelamin">
            <SelectInput {...register("jenisKelamin")}>
              <option value="">—</option>
              {Object.entries(JENIS_KELAMIN_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Kepegawaian & Jabatan
        </h3>
        <FormField label="Satuan Kerja" required error={errors.unitKerjaId?.message}>
          <SelectInput
            {...register("unitKerjaId", { required: "Wajib dipilih" })}
            defaultValue=""
          >
            <option value="" disabled>
              Pilih satuan kerja…
            </option>
            {options.unitKerja.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>
        <FormField label="Jabatan" required error={errors.jabatan?.message}>
          <TextInput {...register("jabatan", { required: "Wajib diisi" })} />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Jenis Jabatan" required error={errors.jenisJabatan?.message}>
            <SelectInput
              {...register("jenisJabatan", { required: "Wajib dipilih" })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih jenis…
              </option>
              {Object.entries(JENIS_JABATAN_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="Jenjang" hint="Untuk jabatan fungsional.">
            <SelectInput {...register("jenjangJabatanId")} defaultValue="">
              <option value="">— Tidak ada —</option>
              {options.jenjang.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nama}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Golongan" required error={errors.golongan?.message}>
            <SelectInput
              {...register("golongan", { required: "Wajib dipilih" })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih golongan…
              </option>
              {options.golongan.map((g) => (
                <option key={g.kode} value={g.kode}>
                  {g.kode}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="Status Kepegawaian">
            <SelectInput {...register("statusKepegawaian")}>
              <option value="">—</option>
              {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Status">
            <SelectInput {...register("status")}>
              {Object.entries(STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="Tanggal Masuk" required error={errors.tanggalMasuk?.message}>
            <DateInput {...register("tanggalMasuk", { required: "Wajib diisi" })} />
          </FormField>
        </div>
      </section>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <SubmitButton isSubmitting={status === "loading"}>
          {isEdit ? "Simpan Perubahan" : "Tambah Pegawai"}
        </SubmitButton>
      </div>
    </form>
  );
}

/**
 * Drawer-hosted Pegawai create/edit form. Mount with a `trigger` (button/icon);
 * the form lazy-loads the record in edit mode and refreshes the list on success.
 */
export function PegawaiFormDrawer({
  trigger,
  mode,
  pegawaiId,
  options,
}: {
  trigger: ReactNode;
  mode: "create" | "edit";
  pegawaiId?: string;
  options: PegawaiFormOptions;
}) {
  return (
    <FormDrawer
      trigger={trigger}
      title={mode === "edit" ? "Edit Pegawai" : "Tambah Pegawai"}
      description={
        mode === "edit"
          ? "Perbarui data pegawai."
          : "Isi data pegawai baru. Field bertanda * wajib."
      }
    >
      {(close) => (
        <PegawaiForm
          mode={mode}
          pegawaiId={pegawaiId}
          options={options}
          onDone={close}
        />
      )}
    </FormDrawer>
  );
}
