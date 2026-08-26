"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Plus } from "lucide-react";
import { Button, Label } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";

interface PegawaiOption {
  id: string;
  nama: string;
  unitKerjaId: string;
}

interface AnggotaDrawerProps {
  timKerjaId: string;
  pegawaiOptions: PegawaiOption[];
  subtreeUnitIds: string[];
  timUnitKerjaId: string;
  /** Map pegawaiId → nama tim utama aktif saat ini — untuk peringatan pindah tim. */
  primaryTimByPegawai: Record<string, string>;
}

interface FormValues {
  pegawaiId: string;
  peran: "KETUA" | "WAKIL" | "ANGGOTA";
  jenis: "PRIMARY" | "SECONDARY";
  tanggalEfektif: string;
  keterangan: string;
}

const EMPTY: FormValues = {
  pegawaiId: "",
  peran: "ANGGOTA",
  jenis: "PRIMARY",
  tanggalEfektif: "",
  keterangan: "",
};

export function AnggotaDrawer({
  timKerjaId,
  pegawaiOptions,
  subtreeUnitIds,
  timUnitKerjaId,
  primaryTimByPegawai,
}: AnggotaDrawerProps) {
  const [jenis, setJenis] = useState<FormValues["jenis"]>("PRIMARY");
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<FormValues, unknown>({
    url: `/api/v1/tim-kerja/${timKerjaId}/anggota`,
    refresh: true,
  });

  const pegawaiList =
    jenis === "PRIMARY"
      ? pegawaiOptions.filter((p) => subtreeUnitIds.includes(p.unitKerjaId))
      : pegawaiOptions;

  const onSubmit = async (values: FormValues): Promise<boolean> => {
    const ok = await submit(values);
    if (ok) reset(EMPTY);
    return ok;
  };

  // KETUA dinonaktifkan untuk SECONDARY (keputusan #6); reset peran bila
  // kombinasi KETUA+SECONDARY terbentuk saat jenis berubah.
  const peranDisabled = watch("jenis") === "SECONDARY";
  const pegawaiTerpilih = watch("pegawaiId");
  const timUtamaSaatIni = pegawaiTerpilih
    ? (primaryTimByPegawai[pegawaiTerpilih] ?? null)
    : null;

  return (
    <FormDrawer
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Tambah Anggota
        </Button>
      }
      title="Tambah Anggota Tim"
      description="Pilih jenis keanggotaan lebih dulu — PRIMARY membatasi pegawai ke subtree satker tim."
    >
      {(close) => (
        <form
          onSubmit={handleSubmit(async (v) => {
            const ok = await onSubmit(v);
            if (ok) close();
          })}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="jenis">Jenis Keanggotaan</Label>
            <select
              id="jenis"
              {...register("jenis")}
              onChange={(e) => {
                const next = e.target.value as FormValues["jenis"];
                setJenis(next);
                if (next === "SECONDARY") setValue("peran", "ANGGOTA");
              }}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="PRIMARY">Utama (pindah tim utama)</option>
              <option value="SECONDARY">Tambahan (penugasan lintas satker)</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pegawaiId">Pegawai</Label>
            <select
              id="pegawaiId"
              {...register("pegawaiId", { required: "Wajib dipilih" })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="">— pilih pegawai —</option>
              {pegawaiList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                  {p.unitKerjaId !== timUnitKerjaId ? ` (satker lain)` : ""}
                </option>
              ))}
            </select>
            {errors.pegawaiId && (
              <p className="text-xs text-destructive">{errors.pegawaiId.message}</p>
            )}
            {jenis === "PRIMARY" && timUtamaSaatIni && (
              <p className="rounded bg-amber-100 px-2 py-1.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                Pegawai sudah punya tim utama: <strong>{timUtamaSaatIni}</strong>.
                Keanggotaan itu akan ditutup pada tanggal efektif − 1 hari.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="peran">Peran</Label>
            <select
              id="peran"
              {...register("peran")}
              disabled={peranDisabled}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm disabled:opacity-50"
            >
              <option value="ANGGOTA">Anggota</option>
              <option value="WAKIL">Wakil</option>
              <option value="KETUA">Ketua</option>
            </select>
            {peranDisabled && (
              <p className="text-xs text-muted-foreground">
                Ketua harus dari keanggotaan utama (keputusan domain).
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="tanggalEfektif">Tanggal Efektif</Label>
            <input
              id="tanggalEfektif"
              type="date"
              {...register("tanggalEfektif", { required: "Wajib diisi" })}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
            {errors.tanggalEfektif && (
              <p className="text-xs text-destructive">{errors.tanggalEfektif.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="keterangan">Keterangan (opsional)</Label>
            <textarea
              id="keterangan"
              {...register("keterangan")}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              rows={2}
            />
          </div>

          <StatusBanner status={status} error={error} />
          <SubmitButton isSubmitting={status === "loading"}>Tambah Anggota</SubmitButton>
        </form>
      )}
    </FormDrawer>
  );
}
