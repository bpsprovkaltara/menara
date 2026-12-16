"use client";

import { ClipboardList, FilePen, FileStack, MessagesSquare, PencilLine, type LucideIcon } from "lucide-react";
import { Label } from "@/presentation/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/presentation/components/ui/radio-group";

export type JenisTiketForm = "KONSULTASI" | "PERUBAHAN_DATA" | "SALINAN_SK" | "PERMINTAAN_SK" | "SURAT_TUGAS";

interface Pilihan {
  value: JenisTiketForm;
  kelompok: "TANYA" | "AJUKAN";
  label: string;
  ringkas: string;
  /** Satu baris pembeda antara dua jenis yang mirip. */
  rincian?: string;
  Ikon: LucideIcon;
}

const KELOMPOK: Record<Pilihan["kelompok"], string> = {
  TANYA: "Bertanya",
  AJUKAN: "Mengajukan permintaan",
};

/**
 * Sumber tunggal kartu jenis tiket. Jenis baru (mis. SURAT_TUGAS dari #96) cukup
 * ditambah satu entri di sini, plus pemetaan masukannya di `buat-tiket-form.tsx`.
 */
export const PILIHAN_JENIS_TIKET: ReadonlyArray<Pilihan> = [
  {
    value: "KONSULTASI",
    kelompok: "TANYA",
    label: "Konsultasi",
    ringkas: "Tanya jawab urusan kepegawaian.",
    Ikon: MessagesSquare,
  },
  {
    value: "PERUBAHAN_DATA",
    kelompok: "AJUKAN",
    label: "Perubahan data",
    ringkas: "Perbaikan presensi atau data kepegawaian Anda.",
    Ikon: PencilLine,
  },
  {
    value: "PERMINTAAN_SK",
    kelompok: "AJUKAN",
    label: "Permintaan SK",
    ringkas: "Minta SDM menerbitkan SK baru untuk Anda.",
    rincian: "SK belum ada; petugas menerbitkan lalu melampirkannya.",
    Ikon: FilePen,
  },
  {
    value: "SALINAN_SK",
    kelompok: "AJUKAN",
    label: "Permintaan Salinan SK",
    ringkas: "Minta salinan pindaian SK yang sudah ada.",
    rincian: "SK sudah terbit; petugas melampirkan salinannya.",
    Ikon: FileStack,
  },
  {
    value: "SURAT_TUGAS",
    kelompok: "AJUKAN",
    label: "Permintaan surat tugas",
    ringkas: "Penugasan pegawai atau mitra untuk suatu kegiatan.",
    Ikon: ClipboardList,
  },
];

/** Kartu pilihan jenis tiket dengan keyboard radio bawaan Radix (panah, spasi). */
export function PilihanJenisTiket({
  value,
  onChange,
  disabled,
}: {
  value: JenisTiketForm;
  onChange: (next: JenisTiketForm) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-medium">Jenis tiket</legend>
      <RadioGroup
        value={value}
        disabled={disabled}
        onValueChange={(next: string) => onChange(next as JenisTiketForm)}
        className="gap-5"
      >
        {(Object.keys(KELOMPOK) as Array<Pilihan["kelompok"]>).map((k) => (
          <div key={k} className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">{KELOMPOK[k]}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {PILIHAN_JENIS_TIKET.filter((p) => p.kelompok === k).map(({ Ikon, ...p }) => (
                <Label
                  key={p.value}
                  className={
                    "group flex cursor-pointer items-start gap-3 rounded-lg border border-border-strong bg-card p-4 font-normal transition-colors " +
                    "hover:border-primary/60 hover:bg-surface-sunken " +
                    "has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-primary " +
                    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 " +
                    "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                  }
                >
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-content-secondary transition-colors group-has-[[data-state=checked]]:bg-primary group-has-[[data-state=checked]]:text-primary-foreground"
                  >
                    <Ikon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-semibold text-foreground">{p.label}</span>
                    <span className="block text-sm text-content-secondary">{p.ringkas}</span>
                    {p.rincian && <span className="block text-xs text-muted-foreground">{p.rincian}</span>}
                  </span>
                  <RadioGroupItem value={p.value} className="mt-0.5 shrink-0" />
                </Label>
              ))}
            </div>
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
