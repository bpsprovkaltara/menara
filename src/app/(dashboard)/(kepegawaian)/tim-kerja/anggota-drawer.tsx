"use client";

import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Badge } from "@/presentation/components/ui/badge";
import { Button } from "@/presentation/components/ui/button";
import { FormSheet } from "@/presentation/components/ui/form-sheet";
import { FormField } from "@/presentation/components/forms/FormField";
import { SelectInput, Textarea, DateInput } from "@/presentation/components/forms/inputs";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import {
  buildAnggotaBody,
  formatBulkSummary,
  resolvePegawaiIds,
  type BulkItemResult,
} from "./anggota-form-shared";
import { PegawaiSearch } from "./pegawai-search";

interface PegawaiOption {
  id: string;
  nama: string;
  unitKerjaId: string;
}

interface AnggotaDrawerProps {
  timKerjaId: string;
  satkerOptions: { id: string; nama: string }[];
  slotOptions: { id: string; nama: string }[];
  pegawaiOptions: PegawaiOption[];
  subtreeBySatker: Record<string, string[]>;
}

interface FormValues {
  unitKerjaId: string;
  jabatanPenugasanId: string;
  pegawaiIds: string[];
  tanggalEfektif: string;
  keterangan: string;
}

const EMPTY: FormValues = {
  unitKerjaId: "",
  jabatanPenugasanId: "",
  pegawaiIds: [],
  tanggalEfektif: "",
  keterangan: "",
};

async function postAnggota(
  timKerjaId: string,
  body: ReturnType<typeof buildAnggotaBody>,
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`/api/v1/tim-kerja/${timKerjaId}/anggota`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    error?: string;
    details?: Array<{ message?: string; path?: string[] }>;
  };
  if (!res.ok || json.success === false) {
    const detail = json.details?.[0];
    const pesanZod =
      detail?.message &&
      (detail.path?.length
        ? `${detail.path.join(".")}: ${detail.message}`
        : detail.message);
    return { ok: false, error: pesanZod ?? json.error ?? `Gagal (${res.status})` };
  }
  return { ok: true };
}

export function AnggotaDrawer({
  timKerjaId,
  satkerOptions,
  slotOptions,
  pegawaiOptions,
  subtreeBySatker,
}: AnggotaDrawerProps) {
  const router = useRouter();
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY });

  const unitKerjaId = useWatch({ control, name: "unitKerjaId" });
  const pegawaiIds = useWatch({ control, name: "pegawaiIds" });

  const pegawaiList = useMemo(() => {
    if (!unitKerjaId) return [];
    const subtree = subtreeBySatker[unitKerjaId] ?? [unitKerjaId];
    return pegawaiOptions.filter((p) => subtree.includes(p.unitKerjaId));
  }, [pegawaiOptions, subtreeBySatker, unitKerjaId]);

  const comboboxOptions = useMemo(
    () => pegawaiList.map((p) => ({ value: p.id, label: p.nama })),
    [pegawaiList],
  );

  const idsTerpilih = resolvePegawaiIds(pegawaiIds);

  const togglePegawai = (id: string, checked: boolean) => {
    const next = checked
      ? [...new Set([...pegawaiIds, id])]
      : pegawaiIds.filter((x) => x !== id);
    setValue("pegawaiIds", next);
    if (next.length > 0) clearErrors("pegawaiIds");
  };

  const onSubmit = async (values: FormValues): Promise<boolean> => {
    const ids = resolvePegawaiIds(values.pegawaiIds);
    if (ids.length === 0) {
      setError("pegawaiIds", { message: "Pilih paling tidak satu pegawai" });
      return false;
    }

    setSubmitStatus("loading");
    setSubmitMessage(null);

    const results: BulkItemResult[] = [];
    for (const id of ids) {
      const nama = pegawaiList.find((p) => p.id === id)?.nama ?? id;
      const posted = await postAnggota(
        timKerjaId,
        buildAnggotaBody({
          pegawaiId: id,
          unitKerjaId: values.unitKerjaId,
          jabatanPenugasanId: values.jabatanPenugasanId,
          tanggalEfektif: values.tanggalEfektif,
          keterangan: values.keterangan,
        }),
      );
      results.push({
        pegawaiId: id,
        nama,
        ok: posted.ok,
        error: posted.error,
      });
    }

    const summary = formatBulkSummary(results);
    if (summary.allOk) {
      setSubmitStatus("success");
      setSubmitMessage(summary.message);
      reset(EMPTY);
      router.refresh();
      return true;
    }
    setSubmitStatus("error");
    setSubmitMessage(summary.message);
    if (summary.okCount > 0) router.refresh();
    return false;
  };

  return (
    <FormSheet
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Tambah Anggota
        </Button>
      }
      title="Tambah Anggota Tim"
      description="Pilih satker dan jabatan penugasan, lalu pegawai di satker itu. Bisa banyak sekaligus, termasuk lebih dari satu ketua."
    >
      {(close) => (
        <form
          noValidate
          onSubmit={handleSubmit(async (v) => {
            const ok = await onSubmit(v);
            if (ok) close();
          })}
          className="space-y-6"
        >
          <StatusBanner
            status={submitStatus}
            error={submitMessage}
            successMessage={submitMessage ?? "Berhasil disimpan."}
          />

          <FormField
            label="Satker"
            required
            error={errors.unitKerjaId?.message}
          >
            <SelectInput
              {...register("unitKerjaId", {
                required: "Wajib dipilih",
                onChange: () => {
                  setValue("pegawaiIds", []);
                  clearErrors("pegawaiIds");
                },
              })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih satker…
              </option>
              {satkerOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Jabatan penugasan"
            required
            error={errors.jabatanPenugasanId?.message}
          >
            <SelectInput
              {...register("jabatanPenugasanId", { required: "Wajib dipilih" })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih jabatan…
              </option>
              {slotOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Pegawai"
            required
            hint={
              !unitKerjaId
                ? "Pilih satker terlebih dahulu."
                : idsTerpilih.length === 0
                  ? "Ketik nama untuk mencari, lalu pilih. Bisa lebih dari satu."
                  : `${idsTerpilih.length} dipilih`
            }
            error={errors.pegawaiIds?.message}
          >
            <PegawaiSearch
              options={comboboxOptions}
              excludeIds={pegawaiIds}
              onSelect={(id) => togglePegawai(id, true)}
              placeholder="Cari nama pegawai…"
            />
            {pegawaiIds.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {pegawaiIds.map((id) => {
                  const opt = comboboxOptions.find((o) => o.value === id);
                  const nama = opt?.label ?? id;
                  return (
                    <li key={id}>
                      <Badge variant="secondary" className="gap-1 pr-1">
                        {nama}
                        <button
                          type="button"
                          className="rounded-sm p-0.5 hover:bg-muted"
                          aria-label={`Hapus ${nama}`}
                          onClick={() => togglePegawai(id, false)}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </FormField>

          <FormField
            label="Tanggal Efektif"
            required
            error={errors.tanggalEfektif?.message}
          >
            <DateInput
              {...register("tanggalEfektif", { required: "Wajib diisi" })}
            />
          </FormField>

          <FormField label="Keterangan" error={errors.keterangan?.message}>
            <Textarea {...register("keterangan")} rows={2} />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <SubmitButton isSubmitting={submitStatus === "loading"}>
              {idsTerpilih.length > 1
                ? `Tambah ${idsTerpilih.length} Anggota`
                : "Tambah Anggota"}
            </SubmitButton>
          </div>
        </form>
      )}
    </FormSheet>
  );
}
