"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@bpsprovkaltara/design-system";
import { StatusBanner } from "@/components/forms/StatusBanner";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { useApiSubmit } from "@/components/forms/useApiSubmit";
import { FormStepper } from "@/components/ui/form-stepper";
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
}: {
  pegawaiId: string;
  initialValues: PegawaiFormValues;
  options: PegawaiFormOptions;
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
    formState: { errors },
  } = useForm<PegawaiFormValues>({ defaultValues: initialValues });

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

  const stepProps = { register, control, setValue, errors, options };

  return (
    <form
      onSubmit={handleSubmit((v) => submit(buildPayload(v, true, options)))}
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
