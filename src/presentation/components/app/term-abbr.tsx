"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";

/**
 * Glossarium istilah/singkatan kepegawaian yang muncul di UI.
 * `panjang` = kepanjangan resmi (kosongkan bila tidak pasti — jangan mengarang),
 * `arti` = penjelasan satu kalimat untuk staf SDM awam.
 */
const GLOSSARY: Record<string, { panjang?: string; arti: string }> = {
  PAK: {
    panjang: "Penetapan Angka Kredit",
    arti: "Dokumen resmi yang menetapkan jumlah angka kredit pegawai sebagai dasar kenaikan pangkat/jabatan.",
  },
  AK: {
    panjang: "Angka Kredit",
    arti: "Nilai kumulatif capaian kinerja pegawai fungsional; harus mencapai ambang tertentu untuk naik pangkat.",
  },
  SKP: {
    panjang: "Sasaran Kinerja Pegawai",
    arti: "Target dan penilaian kinerja tahunan pegawai; predikatnya memengaruhi perolehan angka kredit.",
  },
  TMT: {
    panjang: "Terhitung Mulai Tanggal",
    arti: "Tanggal resmi mulai berlakunya suatu status kepegawaian (CPNS, golongan, atau jabatan).",
  },
  JF: {
    panjang: "Jabatan Fungsional",
    arti: "Jabatan yang kenaikan jenjangnya dinilai lewat angka kredit, bukan struktur organisasi.",
  },
  ABK: {
    panjang: "Analisis Beban Kerja",
    arti: "Perhitungan jumlah pegawai yang dibutuhkan tiap jabatan berdasarkan beban kerja (Kepka 182/2024).",
  },
  IST: {
    panjang: "Internal Selection Test",
    arti: "Tes seleksi internal calon tugas belajar; lulus/nominasi menambah poin penilaian tugas belajar.",
  },
  TBIB: {
    panjang: "Tugas Belajar / Izin Belajar",
    arti: "Skema penilaian kelayakan pegawai untuk tugas belajar atau izin belajar. Angka skor adalah tabel kerja kantor (tidak diatur).",
  },
  "CA/CC": {
    arti: "Jenjang peran agen perubahan (CC lebih tinggi dari CA); menambah poin penilaian tugas belajar.",
  },
};

/**
 * Singkatan dengan tooltip kepanjangan + penjelasan awam.
 * Pakai di kemunculan pertama istilah pada tiap halaman.
 */
export function TermAbbr({ term }: { term: keyof typeof GLOSSARY | string }) {
  const entri = GLOSSARY[term];
  if (!entri) return <>{term}</>;
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help underline decoration-dashed decoration-content-tertiary underline-offset-2">
            {term}
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-64">
          {entri.panjang ? (
            <>
              <span className="font-semibold">{entri.panjang}.</span>{" "}
              {entri.arti}
            </>
          ) : (
            entri.arti
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
