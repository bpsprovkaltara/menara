"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EChart } from "@/presentation/components/charts/echart";
import { useChartTokens } from "@/presentation/components/charts/use-chart-tokens";
import type { LangkahAlur, SelisihSatker } from "./abk-presenters";
import { buildAlurPegawaiOption, buildSelisihSatkerOption } from "./grafik-perencanaan-option";

const TINGGI_ALUR = 260;
/** Di bawah lebar ini label sumbu air terjun dipendekkan. */
const LEBAR_SEMPIT = 520;
const TINGGI_BARIS_SATKER = 34;

/** Air terjun alur pegawai aktif → mengisi formasi, dengan garis kebutuhan. */
export function AlurPegawaiChart({ langkah, kebutuhan }: { langkah: LangkahAlur[]; kebutuhan: number }) {
  const tokens = useChartTokens();
  const wadahRef = useRef<HTMLDivElement>(null);
  const [sempit, setSempit] = useState(false);
  useEffect(() => {
    const el = wadahRef.current;
    if (!el) return;
    // ResizeObserver memanggil callback sekali saat observe().
    const observer = new ResizeObserver(() => setSempit(el.clientWidth < LEBAR_SEMPIT));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const option = useMemo(
    () => (tokens ? buildAlurPegawaiOption(langkah, kebutuhan, tokens, { ringkas: sempit }) : null),
    [langkah, kebutuhan, tokens, sempit],
  );
  const akhir = langkah[langkah.length - 1];
  const aria = `Alur pegawai: ${langkah
    .filter((l) => l.jenis === "total")
    .map((l) => `${l.label} ${l.nilai}`)
    .join(", ")}; kebutuhan ${kebutuhan}${akhir ? `, selisih ${kebutuhan - akhir.nilai}` : ""}.`;

  return (
    <div>
      <ul className="mb-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-content-secondary [&>li]:m-0">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-1" aria-hidden />
          Jumlah pegawai
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-4/75" aria-hidden />
          Keluar dari rantai
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-[1.5px] border-dashed border-content-secondary" aria-hidden />
          Kebutuhan
        </li>
      </ul>
      <div ref={wadahRef} data-grafik style={{ height: TINGGI_ALUR }}>
        {option && <EChart option={option} ariaLabel={aria} style={{ height: TINGGI_ALUR, width: "100%" }} />}
      </div>
    </div>
  );
}

/** Batang divergen selisih kebutuhan − pegawai tersedia per satker. */
export function SelisihSatkerChart({ data }: { data: SelisihSatker[] }) {
  const tokens = useChartTokens();
  const option = useMemo(() => (tokens ? buildSelisihSatkerOption(data, tokens) : null), [data, tokens]);
  const tinggi = Math.max(140, data.length * TINGGI_BARIS_SATKER + 16);
  const kurang = data.filter((d) => d.selisih > 0).length;
  const lebih = data.filter((d) => d.selisih < 0).length;

  return (
    <div>
      <ul className="mb-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-content-secondary [&>li]:m-0">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-4" aria-hidden />
          Kurang ({kurang} satker)
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-chart-3" aria-hidden />
          Lebih ({lebih} satker)
        </li>
      </ul>
      <div data-grafik style={{ height: tinggi }}>
        {option && (
          <EChart
            option={option}
            ariaLabel={`Selisih pegawai per satker: ${data.map((d) => `${d.label} ${d.selisih > 0 ? "+" : ""}${d.selisih}`).join(", ")}.`}
            style={{ height: tinggi, width: "100%" }}
          />
        )}
      </div>
    </div>
  );
}
