"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EChart } from "@/presentation/components/charts/echart";
import { fmtAngka } from "@/presentation/components/charts/chart-theme";
import { useChartTokens } from "@/presentation/components/charts/use-chart-tokens";
import type { RankingBaris } from "@/core/use-cases/kelayakan/RankingKelayakan";
import { buildTopSkorOption, PANJANG_NAMA_SEMPIT } from "./top-skor-option";

const TINGGI_BARIS = 40;
/** Di bawah lebar ini nama dipotong lebih pendek supaya batang tidak tergencet. */
const LEBAR_SEMPIT = 480;

/**
 * Horizontal bar top-10 skor kelayakan. Tinggi mengikuti jumlah baris;
 * panjang nama mengikuti lebar kartu; aria-label menyebut pegawai teratas dan
 * rata-rata untuk pembaca layar.
 */
export function TopSkorChart({
  baris,
  rataRata,
}: {
  baris: RankingBaris[];
  rataRata: number;
}) {
  const tokens = useChartTokens();
  const wadahRef = useRef<HTMLDivElement>(null);
  const [sempit, setSempit] = useState(false);

  useEffect(() => {
    const el = wadahRef.current;
    if (!el) return;
    // ResizeObserver memanggil callback sekali saat observe(), jadi tidak
    // perlu pengukuran awal terpisah.
    const observer = new ResizeObserver(() => setSempit(el.clientWidth < LEBAR_SEMPIT));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const top10 = useMemo(() => baris.filter((b) => b.rank <= 10), [baris]);
  const option = useMemo(
    () =>
      tokens
        ? buildTopSkorOption(top10, rataRata, tokens, sempit ? { panjangNama: PANJANG_NAMA_SEMPIT } : {})
        : null,
    [top10, rataRata, tokens, sempit],
  );
  const tinggi = Math.max(140, top10.length * TINGGI_BARIS + 52);
  const teratas = top10[0];
  const aria = teratas
    ? `Top ${top10.length} skor kelayakan. Tertinggi ${teratas.namaLengkap} dengan ${teratas.totalPoin} poin; rata-rata ${fmtAngka(rataRata, 1)}.`
    : "Top skor kelayakan kosong.";

  return (
    <div ref={wadahRef} data-grafik style={{ height: tinggi }}>
      {option && <EChart option={option} ariaLabel={aria} style={{ height: tinggi, width: "100%" }} />}
    </div>
  );
}
