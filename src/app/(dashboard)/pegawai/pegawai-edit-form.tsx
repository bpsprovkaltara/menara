"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button, Skeleton } from "@bpsprovkaltara/design-system";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormStepper } from "@/components/ui/form-stepper";
import {
  IdentitasStep,
  PenempatanStep,
  StatusStep,
} from "./pegawai-form-step-fields";
import {
  buildPayload,
  EDIT_STEPS,
  EMPTY,
  mapApiToFormValues,
  STEP_FIELDS,
  type PegawaiFormOptions,
  type PegawaiFormValues,
} from "./pegawai-form-shared";

export function PegawaiEditForm({
  pegawaiId,
  options,
}: {
  pegawaiId: string;
  options: PegawaiFormOptions;
}) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    trigger,
    formState: { errors },
  } = useForm<PegawaiFormValues>({ defaultValues: EMPTY });

  const { submit, status, error } = useApiSubmit<
    ReturnType<typeof buildPayload>
  >({
    url: `/api/v1/pegawai/${pegawaiId}`,
    method: "PATCH",
    onSuccess: () => {
      router.push(`/pegawai/${pegawaiId}`);
      router.refresh();
    },
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/v1/pegawai/${pegawaiId}`);
        const json = (await res.json()) as { data?: Record<string, unknown> };
        if (!active || !json.data) return;
        reset(mapApiToFormValues(json.data));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [pegawaiId, reset]);

  const stepId = EDIT_STEPS[currentStep].id;
  const isLastStep = currentStep === EDIT_STEPS.length - 1;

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
      onSubmit={handleSubmit((v) => submit(buildPayload(v, true)))}
      className="space-y-6"
    >
      <FormStepper
        steps={[...EDIT_STEPS]}
        currentStep={currentStep}
        onStepClick={handleStepClick}
      />

      <StatusBanner status={status} error={error} />

      {stepId === "identitas" && (
        <IdentitasStep
          register={register}
          errors={errors}
          options={options}
          isEdit
        />
      )}
      {stepId === "penempatan" && (
        <PenempatanStep register={register} errors={errors} options={options} />
      )}
      {stepId === "status" && (
        <StatusStep register={register} errors={errors} options={options} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <Button variant="outline" asChild>
          <Link href={`/pegawai/${pegawaiId}`}>Batal</Link>
        </Button>
        <div className="flex gap-2">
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
