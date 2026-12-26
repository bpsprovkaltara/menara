"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/presentation/components/ui/button";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";
import { FormStepper } from "@/presentation/components/app/form-stepper";
import {
  IdentitasStep,
  PendidikanStep,
  PenempatanStep,
  StatusStep,
} from "./pegawai-form-step-fields";
import {
  buildPayload,
  EDIT_STEPS,
  STEP_FIELDS,
  type PegawaiFormOptions,
  type PegawaiFormValues,
} from "./pegawai-form-shared";

export function PegawaiEditForm({
  pegawaiId,
  initialValues,
  options,
  variant = "page",
  onSuccess,
  onCancel,
}: {
  pegawaiId: string;
  initialValues: PegawaiFormValues;
  options: PegawaiFormOptions;
  variant?: "page" | "sheet";
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    trigger,
    formState: { errors, isDirty },
  } = useForm<PegawaiFormValues>({ defaultValues: initialValues });

  const { submit, status, error } = useApiSubmit<
    ReturnType<typeof buildPayload>
  >({
    url: `/api/v1/pegawai/${pegawaiId}`,
    method: "PATCH",
    onSuccess: () => {
      if (onSuccess) {
        onSuccess();
      } else {
        router.push(`/pegawai/${pegawaiId}`);
      }
      router.refresh();
    },
  });

  const isUnsaved = isDirty && status !== "success";

  // Guard perubahan belum tersimpan saat menutup/refresh tab. Native API, tanpa dep.
  useEffect(() => {
    if (!isUnsaved) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isUnsaved]);

  const stepId = EDIT_STEPS[currentStep].id;
  const currentStepMeta = EDIT_STEPS[currentStep];
  const isLastStep = currentStep === EDIT_STEPS.length - 1;
  const stepErrors = EDIT_STEPS.map((s) =>
    STEP_FIELDS[s.id].some((f) => errors[f])
  );

  const goToStep = async (target: number) => {
    if (target < currentStep) {
      setCurrentStep(target);
      return;
    }
    if (target > currentStep) {
      const fields = STEP_FIELDS[stepId];
      const valid = await trigger(fields);
      if (!valid) return;
    }
    setCurrentStep(target);
    setMaxVisitedStep((prev) => Math.max(prev, target));
  };

  const handleNext = async () => {
    const fields = STEP_FIELDS[stepId];
    const valid = await trigger(fields);
    if (!valid) return;
    if (isLastStep) return;
    const next = currentStep + 1;
    setCurrentStep(next);
    setMaxVisitedStep((prev) => Math.max(prev, next));
  };

  const handleStepClick = (index: number) => {
    if (index <= maxVisitedStep) {
      void goToStep(index);
    }
  };

  const stepProps = { register, control, setValue, errors, options };

  const handleCancelClick = (e: React.MouseEvent) => {
    if (isUnsaved && !window.confirm("Perubahan belum disimpan akan hilang. Batalkan?")) {
      e.preventDefault();
      return;
    }
    onCancel?.();
  };

  const isSheet = variant === "sheet";

  return (
    <form onSubmit={handleSubmit((v) => submit(buildPayload(v, true, options)))}>
      {/* Padding body dikelola di sini (CardContent p-0) agar footer sticky
          flush ke tepi card tanpa negative margin. */}
      <div className={isSheet ? "space-y-6 pb-4" : "space-y-6 px-6 pb-4 pt-6"}>
        <FormStepper
          steps={[...EDIT_STEPS]}
          currentStep={currentStep}
          onStepClick={handleStepClick}
          stepErrors={stepErrors}
        />

        <StatusBanner status={status} error={error} />

        {/* Remount per langkah: isi langkah masuk dengan fade + naik tipis (T6). */}
        <div
          key={stepId}
          className="space-y-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ease-out"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-content-primary">
              {currentStepMeta.label}
            </h2>
            {currentStepMeta.description && (
              <p className="text-sm text-content-tertiary">
                {currentStepMeta.description}
              </p>
            )}
          </div>

          {stepId === "identitas" && (
            <IdentitasStep
              {...stepProps}
              isEdit
            />
          )}
          {stepId === "penempatan" && (
            <PenempatanStep {...stepProps} />
          )}
          {stepId === "status" && (
            <StatusStep {...stepProps} />
          )}
          {stepId === "pendidikan" && (
            <PendidikanStep {...stepProps} />
          )}
        </div>
      </div>

      <div
        className={
          isSheet
            ? "sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card/95 py-4 backdrop-blur"
            : "sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-card/95 px-6 py-4 backdrop-blur"
        }
      >
        {onCancel ? (
          <Button type="button" variant="outline" onClick={handleCancelClick}>
            Batal
          </Button>
        ) : (
          <Button variant="outline" asChild>
            <Link href={`/pegawai/${pegawaiId}`} onClick={handleCancelClick}>
              Batal
            </Link>
          </Button>
        )}
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-content-tertiary sm:inline">
            Langkah {currentStep + 1}/{EDIT_STEPS.length}
          </span>
          {currentStep > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentStep(currentStep - 1)}
            >
              Kembali
            </Button>
          )}
          {isLastStep ? (
            <SubmitButton isSubmitting={status === "loading"}>
              Simpan Perubahan
            </SubmitButton>
          ) : (
            <Button type="button" onClick={() => void handleNext()}>
              Lanjut
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
