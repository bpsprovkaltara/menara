"use client";

import { Controller } from "react-hook-form";
import type {
  Control,
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import { FormField } from "@/components/forms/FormField";
import {
  TextInput,
  SelectInput,
  DateInput,
  Textarea,
} from "@/components/forms/inputs";
import {
  JENIS_JABATAN_LABELS,
  JENIS_KELAMIN_LABELS,
  STATUS_KEPEGAWAIAN_LABELS,
  STATUS_LABELS,
} from "@/shared/constants";
import type { PegawaiFormOptions, PegawaiFormValues } from "./pegawai-form-shared";

type StepFieldsProps = {
  register: UseFormRegister<PegawaiFormValues>;
  control: Control<PegawaiFormValues>;
  setValue: UseFormSetValue<PegawaiFormValues>;
  errors: FieldErrors<PegawaiFormValues>;
  options: PegawaiFormOptions;
  isEdit?: boolean;
};

export function IdentitasStep({
  register,
  control,
  errors,
  isEdit = false,
}: StepFieldsProps) {
  return (
    <section className="space-y-4">
      <FormField label="Nama Lengkap" required error={errors.namaLengkap?.message}>
        <TextInput {...register("namaLengkap", { required: "Wajib diisi" })} />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="NIP" required={!isEdit} error={errors.nip?.message}>
          <TextInput
            {...register("nip", isEdit ? {} : { required: "Wajib diisi" })}
            disabled={isEdit}
          />
        </FormField>
        <FormField label="NIP BPS" error={errors.nipBps?.message}>
          <TextInput {...register("nipBps")} />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Email" required error={errors.email?.message}>
          <TextInput
            type="email"
            {...register("email", { required: "Wajib diisi" })}
          />
        </FormField>
        <FormField label="Username" error={errors.username?.message}>
          <TextInput {...register("username")} />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Nomor HP">
          <TextInput {...register("nomorHp")} />
        </FormField>
        <FormField label="Jenis Kelamin">
          <Controller
            name="jenisKelamin"
            control={control}
            render={({ field }) => (
              <SelectInput {...field}>
                <option value="">-</option>
                {Object.entries(JENIS_KELAMIN_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            )}
          />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Tempat Lahir">
          <TextInput {...register("tempatLahir")} />
        </FormField>
        <FormField label="Tanggal Lahir">
          <DateInput {...register("tanggalLahir")} />
        </FormField>
      </div>
      <FormField label="Agama">
        <TextInput {...register("agama")} />
      </FormField>
      <FormField label="Alamat Asal">
        <Textarea {...register("alamatAsal")} />
      </FormField>
    </section>
  );
}

export function PenempatanStep({
  register,
  control,
  setValue,
  errors,
  options,
}: StepFieldsProps) {
  return (
    <section className="space-y-4">
      <FormField label="Satuan Kerja" required error={errors.unitKerjaId?.message}>
        <Controller
          name="unitKerjaId"
          control={control}
          rules={{ required: "Wajib dipilih" }}
          render={({ field }) => (
            <SelectInput {...field}>
              <option value="" disabled>
                Pilih satuan kerja...
              </option>
              {options.unitKerja.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama}
                </option>
              ))}
            </SelectInput>
          )}
        />
      </FormField>
      <FormField label="Atasan">
        <Controller
          name="atasanId"
          control={control}
          render={({ field }) => (
            <SelectInput {...field}>
              <option value="">- Tidak ada -</option>
              {options.atasan.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nama}
                </option>
              ))}
            </SelectInput>
          )}
        />
      </FormField>
      <FormField label="Jabatan" required error={errors.jabatan?.message}>
        <TextInput {...register("jabatan", { required: "Wajib diisi" })} />
      </FormField>
      <FormField label="Jabatan Penugasan">
        <TextInput {...register("jabatanPenugasan")} />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Jenis Jabatan" required error={errors.jenisJabatan?.message}>
          <Controller
            name="jenisJabatan"
            control={control}
            rules={{ required: "Wajib dipilih" }}
            render={({ field }) => (
              <SelectInput {...field}>
                <option value="" disabled>
                  Pilih jenis...
                </option>
                {Object.entries(JENIS_JABATAN_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            )}
          />
        </FormField>
        <FormField label="Jenjang" hint="Untuk jabatan fungsional.">
          <Controller
            name="jenjangJabatanId"
            control={control}
            render={({ field }) => (
              <SelectInput {...field}>
                <option value="">- Tidak ada -</option>
                {options.jenjang.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama}
                  </option>
                ))}
              </SelectInput>
            )}
          />
        </FormField>
      </div>
      <input type="hidden" {...register("golonganId")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Golongan" required error={errors.golongan?.message}>
          <Controller
            name="golongan"
            control={control}
            rules={{ required: "Wajib dipilih" }}
            render={({ field }) => (
              <SelectInput
                {...field}
                onChange={(event) => {
                  field.onChange(event);
                  const option = options.golongan.find(
                    (g) => g.kode === event.target.value
                  );
                  setValue("golonganId", option?.id ?? "", {
                    shouldDirty: true,
                  });
                }}
              >
                <option value="" disabled>
                  Pilih golongan...
                </option>
                {options.golongan.map((g) => (
                  <option key={g.id} value={g.kode}>
                    {g.kode}
                  </option>
                ))}
              </SelectInput>
            )}
          />
        </FormField>
        <FormField label="Eselon">
          <TextInput {...register("eselon")} />
        </FormField>
      </div>
    </section>
  );
}

export function StatusStep({ register, control, errors }: StepFieldsProps) {
  return (
    <section className="space-y-4">
      <FormField label="Status Kepegawaian">
        <Controller
          name="statusKepegawaian"
          control={control}
          render={({ field }) => (
            <SelectInput {...field}>
              <option value="">-</option>
              {Object.entries(STATUS_KEPEGAWAIAN_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </SelectInput>
          )}
        />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Status">
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <SelectInput {...field}>
                {Object.entries(STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            )}
          />
        </FormField>
        <FormField label="Tanggal Masuk" required error={errors.tanggalMasuk?.message}>
          <DateInput {...register("tanggalMasuk", { required: "Wajib diisi" })} />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField
          label="TMT CPNS"
          hint="TMT = Terhitung Mulai Tanggal, tanggal resmi mulai berlakunya status."
        >
          <DateInput {...register("tmtCpns")} />
        </FormField>
        <FormField label="TMT Golongan">
          <DateInput {...register("tmtGolongan")} />
        </FormField>
        <FormField label="TMT Jabatan">
          <DateInput {...register("tmtJabatan")} />
        </FormField>
      </div>
    </section>
  );
}

export function PendidikanStep({ register }: StepFieldsProps) {
  return (
    <section className="space-y-4">
      <FormField label="Pendidikan Terakhir">
        <TextInput {...register("pendidikanTerakhir")} />
      </FormField>
      <FormField label="Tanggal Ijazah">
        <DateInput {...register("tglIjazah")} />
      </FormField>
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
      <div>
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-content-tertiary">
          Pendidikan
        </h3>
        <PendidikanStep {...props} />
      </div>
    </div>
  );
}
