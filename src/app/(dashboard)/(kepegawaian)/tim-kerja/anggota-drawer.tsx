"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Alert, AlertDescription, Badge, Button } from "@bpsprovkaltara/design-system";
import { FormDrawer } from "@/components/ui/form-drawer";
import { FormField } from "@/components/forms/FormField";
import { SelectInput, Textarea, DateInput } from "@/components/forms/inputs";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import {
  buildAnggotaBody,
  formatBulkSummary,
  pegawaiOptionLabel,
  resolvePegawaiIds,
  type BulkItemResult,
  type PeranDrawer,
} from "./anggota-form-shared";
import { PegawaiSearch } from "./pegawai-search";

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
  peran: PeranDrawer | "";
  pegawaiId: string;
  pegawaiIds: string[];
  tanggalEfektif: string;
  keterangan: string;
}

const EMPTY: FormValues = {
  peran: "",
  pegawaiId: "",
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
  pegawaiOptions,
  subtreeUnitIds,
  timUnitKerjaId,
  primaryTimByPegawai,
}: AnggotaDrawerProps) {
  const router = useRouter();
  const [submitStatus, setSubmitStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: EMPTY });

  const peran = watch("peran");
  const pegawaiId = watch("pegawaiId");
  const pegawaiIds = watch("pegawaiIds");

  const pegawaiList = useMemo(
    () => pegawaiOptions.filter((p) => subtreeUnitIds.includes(p.unitKerjaId)),
    [pegawaiOptions, subtreeUnitIds],
  );

  const comboboxOptions = useMemo(
    () =>
      pegawaiList.map((p) => ({
        value: p.id,
        label: pegawaiOptionLabel(p.nama, p.unitKerjaId, timUnitKerjaId),
      })),
    [pegawaiList, timUnitKerjaId],
  );

  const idsTerpilih = resolvePegawaiIds(peran, pegawaiId, pegawaiIds);

  const yangPunyaTimUtama = idsTerpilih
    .map((id) => {
      const namaTim = primaryTimByPegawai[id];
      const pegawai = pegawaiList.find((p) => p.id === id);
      return namaTim && pegawai ? { nama: pegawai.nama, tim: namaTim } : null;
    })
    .filter((x): x is { nama: string; tim: string } => x !== null);

  const togglePegawai = (id: string, checked: boolean) => {
    const next = checked
      ? [...new Set([...pegawaiIds, id])]
      : pegawaiIds.filter((x) => x !== id);
    setValue("pegawaiIds", next);
    if (next.length > 0) clearErrors("pegawaiIds");
  };

  const onSubmit = async (values: FormValues): Promise<boolean> => {
    if (!values.peran) return false;
    const ids = resolvePegawaiIds(values.peran, values.pegawaiId, values.pegawaiIds);
    if (ids.length === 0) {
      setError(values.peran === "KETUA" ? "pegawaiId" : "pegawaiIds", {
        message: values.peran === "KETUA" ? "Wajib dipilih" : "Pilih paling tidak satu pegawai",
      });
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
          peran: values.peran,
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
    <FormDrawer
      trigger={
        <Button size="sm" iconLeft={<Plus className="h-4 w-4" />}>
          Tambah Anggota
        </Button>
      }
      title="Tambah Anggota Tim"
      description="Pilih peran, lalu pegawai. Ketua satu orang; Anggota bisa banyak sekaligus."
    >
      {(close) => (
        <form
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
            label="Peran"
            required
            error={errors.peran?.message}
          >
            <SelectInput
              {...register("peran", {
                required: "Wajib dipilih",
                onChange: () => {
                  setValue("pegawaiId", "");
                  setValue("pegawaiIds", []);
                  clearErrors(["pegawaiId", "pegawaiIds"]);
                },
              })}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih peran…
              </option>
              <option value="KETUA">Ketua</option>
              <option value="ANGGOTA">Anggota</option>
            </SelectInput>
          </FormField>

          {peran === "KETUA" ? (
            <FormField
              label="Pegawai"
              required
              hint="Ketik nama untuk mencari, lalu pilih."
              error={errors.pegawaiId?.message}
            >
              {pegawaiId ? (
                <p className="mb-2 text-sm text-foreground">
                  {comboboxOptions.find((o) => o.value === pegawaiId)?.label ?? pegawaiId}
                </p>
              ) : null}
              <PegawaiSearch
                options={comboboxOptions}
                excludeIds={pegawaiId ? [pegawaiId] : []}
                onSelect={(id) => {
                  setValue("pegawaiId", id);
                  clearErrors("pegawaiId");
                }}
                placeholder="Cari nama pegawai…"
              />
            </FormField>
          ) : null}

          {peran === "ANGGOTA" ? (
            <FormField
              label="Pegawai"
              required
              hint={
                idsTerpilih.length === 0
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
          ) : null}

          {yangPunyaTimUtama.length === 1 ? (
            <Alert variant="warning">
              <AlertDescription>
                {yangPunyaTimUtama[0].nama} sudah punya tim utama:{" "}
                <strong>{yangPunyaTimUtama[0].tim}</strong>. Keanggotaan itu
                akan ditutup pada tanggal efektif − 1 hari.
              </AlertDescription>
            </Alert>
          ) : null}
          {yangPunyaTimUtama.length > 1 ? (
            <Alert variant="warning">
              <AlertDescription>
                {yangPunyaTimUtama.length} dari {idsTerpilih.length} terpilih
                sudah punya tim utama
                {yangPunyaTimUtama.length <= 3
                  ? `: ${yangPunyaTimUtama.map((x) => x.nama).join(", ")}`
                  : ""}
                . Keanggotaan itu akan ditutup pada tanggal efektif − 1 hari.
              </AlertDescription>
            </Alert>
          ) : null}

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
              {peran === "ANGGOTA" && idsTerpilih.length > 1
                ? `Tambah ${idsTerpilih.length} Anggota`
                : "Tambah Anggota"}
            </SubmitButton>
          </div>
        </form>
      )}
    </FormDrawer>
  );
}
