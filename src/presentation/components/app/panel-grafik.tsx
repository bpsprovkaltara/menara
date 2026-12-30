"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/presentation/lib/utils";
import { Card } from "@/presentation/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/presentation/components/ui/tabs";

export interface TabGrafik {
  id: string;
  /** Label pendek di tab, mis. "Per bulan". */
  label: string;
  /** Satu kalimat di bawah judul panel untuk tab yang sedang aktif. */
  keterangan?: string;
  isi: ReactNode;
}

/**
 * Satu kartu untuk semua grafik detail halaman ringkasan. Grafik disusun
 * sebagai tab, bukan kartu bertumpuk, supaya tabel di bawahnya tetap dekat
 * dengan layar pertama. Hanya tab aktif yang dirender (ECharts dibuat saat
 * tab dibuka), sehingga ukuran kanvas selalu sesuai lebar kartu.
 */
export function PanelGrafik({
  judul,
  tab,
  className,
}: {
  judul: string;
  tab: TabGrafik[];
  className?: string;
}) {
  const [aktif, setAktif] = useState(tab[0]?.id ?? "");
  const sekarang = tab.find((t) => t.id === aktif) ?? tab[0];
  if (!sekarang) return null;

  return (
    <Card
      variant="surface"
      data-panel-grafik
      className={cn("flex flex-col overflow-hidden", className)}
    >
      <Tabs value={sekarang.id} onValueChange={setAktif} className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-5 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-content-primary">{judul}</h2>
            {sekarang.keterangan ? (
              <p className="mt-0.5 text-xs text-content-tertiary">{sekarang.keterangan}</p>
            ) : null}
          </div>
          {tab.length > 1 ? (
            <TabsList aria-label={judul} className="h-8 shrink-0">
              {tab.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="h-6 px-2.5 text-xs">
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          ) : null}
        </div>
        {tab.map((t) => (
          <TabsContent
            key={t.id}
            value={t.id}
            className="mt-0 flex flex-1 flex-col justify-center px-5 pb-5 pt-4 sm:px-6"
          >
            {t.isi}
          </TabsContent>
        ))}
      </Tabs>
    </Card>
  );
}
