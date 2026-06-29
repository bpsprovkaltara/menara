"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { FormField } from "@/components/forms/FormField";
import { TextInput, SelectInput, DateInput } from "@/components/forms/inputs";
import {
  JENIS_JABATAN_LABELS,
  JENIS_KELAMIN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
  STATUS_LABELS,
} from "@/shared/constants";
import type { PegawaiFormOptions, PegawaiFormValues } from "./pegawai-form-shared";

type StepFieldsProps = {
  register: UseFormRegister<PegawaiFormValues>;
  errors: FieldErrors<PegawaiFormValues>;
  options: PegawaiFormOptions;
  isEdit?: boolean;
};

export function IdentitasStep({
  register,
  errors,
  isEdit = false,
}: StepFieldsProps) {
  return (
    <section className="space-y-4">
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
            <option value="">-</option>
            {Object.entries(JENIS_KELAMIN_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>
    </section>
  );
}

export function PenempatanStep({ register, errors, options }: StepFieldsProps) {
  return (
    <section className="space-y-4">
      <FormField label="Satuan Kerja" required error={errors.unitKerjaId?.message}>
        <SelectInput
          {...register("unitKerjaId", { required: "Wajib dipilih" })}
          defaultValue=""
        >
          <option value="" disabled>
            Pilih satuan kerja...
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
              Pilih jenis...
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
            <option value="">- Tidak ada -</option>
            {options.jenjang.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nama}
              </option>
            ))}
          </SelectInput>
        </FormField>
      </div>
      <FormField label="Golongan" required error={errors.golongan?.message}>
        <SelectInput
          {...register("golongan", { required: "Wajib dipilih" })}
          defaultValue=""
        >
          <option value="" disabled>
            Pilih golongan...
          </option>
          {options.golongan.map((g) => (
            <option key={g.kode} value={g.kode}>
              {g.kode}
            </option>
          ))}
        </SelectInput>
      </FormField>
    </section>
  );
}

export function StatusStep({ register, errors }: StepFieldsProps) {
  return (
    <section className="space-y-4">
      <FormField label="Status Kepegawaian">
        <SelectInput {...register("statusKepegawaian")}>
          <option value="">-</option>
          {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </SelectInput>
      </FormField>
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
  );
}

/** All steps in one scroll - used by the create drawer. */
export function PegawaiCreateFields(props: StepFieldsProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Identitas
        </h3>
        <IdentitasStep {...props} isEdit={false} />
      </div>
      <div>
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Kepegawaian & Jabatan
        </h3>
        <PenempatanStep {...props} />
      </div>
      <div>
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Status & Masa Kerja
        </h3>
        <StatusStep {...props} />
      </div>
    </div>
  );
}
