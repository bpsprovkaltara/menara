"use client";

import { useState } from "react";
import { Textarea } from "@/presentation/components/forms/inputs";
import { SubmitButton } from "@/presentation/components/forms/SubmitButton";
import { StatusBanner } from "@/presentation/components/forms/StatusBanner";
import { useApiSubmit } from "@/presentation/components/forms/useApiSubmit";

export function ReplyForm({ tiketId }: { tiketId: string }) {
  const [isi, setIsi] = useState("");

  const { submit, status, error } = useApiSubmit<{ isi: string }>({
    url: `/api/v1/tiket/${tiketId}/balas`,
    method: "POST",
    refresh: true,
    onSuccess: () => setIsi(""),
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isi.trim()) return;
    await submit({ isi });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <StatusBanner status={status} error={error} successMessage="Balasan terkirim." />
      <Textarea
        value={isi}
        onChange={(e) => setIsi(e.target.value)}
        placeholder="Tulis balasan..."
        rows={3}
        maxLength={5000}
      />
      <SubmitButton isSubmitting={status === "loading"}>Kirim Balasan</SubmitButton>
    </form>
  );
}
