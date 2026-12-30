/**
 * PanelGrafik (tab grafik ringkasan) dan ListToolbar `rapat`: render awal SSR.
 */

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { PanelGrafik } from "@/presentation/components/app/panel-grafik";
import { ListToolbar } from "@/presentation/components/patterns/list-toolbar";

describe("PanelGrafik", () => {
  it("render tab pertama saja, dengan keterangannya dan daftar tab", () => {
    const html = renderToStaticMarkup(
      createElement(PanelGrafik, {
        judul: "Analisis proyeksi",
        tab: [
          { id: "a", label: "Tahapan", keterangan: "Alur JF.", isi: "[isi-a]" },
          { id: "b", label: "Per bulan", keterangan: "Per bulan proyeksi.", isi: "[isi-b]" },
        ],
      }),
    );
    expect(html).toContain("Analisis proyeksi");
    expect(html).toContain("Alur JF.");
    expect(html).toContain("[isi-a]");
    // Tab yang tidak aktif tidak dirender, jadi grafiknya dibuat saat dibuka.
    expect(html).not.toContain("[isi-b]");
    expect(html).not.toContain("Per bulan proyeksi.");
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Per bulan");
    expect(html).toContain("data-panel-grafik");
  });

  it("satu tab: tanpa daftar tab; tanpa tab: tidak merender apa pun", () => {
    const satu = renderToStaticMarkup(
      createElement(PanelGrafik, {
        judul: "Sebaran",
        tab: [{ id: "a", label: "Top 10", isi: "[isi]" }],
      }),
    );
    expect(satu).toContain("[isi]");
    expect(satu).not.toContain('role="tablist"');
    expect(renderToStaticMarkup(createElement(PanelGrafik, { judul: "x", tab: [] }))).toBe("");
  });
});

describe("ListToolbar rapat", () => {
  it("chip, ringkasan, dan aksi dalam satu baris tanpa garis pemisah", () => {
    const html = renderToStaticMarkup(
      createElement(ListToolbar, {
        rapat: true,
        chips: "[chips]",
        summary: "Kondisi per 2026-12-31",
        actions: "[aksi]",
      }),
    );
    expect(html).toContain("[chips]");
    expect(html).toContain("Kondisi per 2026-12-31");
    expect(html).toContain("[aksi]");
    expect(html).toContain("ml-auto");
    expect(html).not.toContain("border-t");
  });

  it("ada pencarian → rapat diabaikan, tata letak biasa", () => {
    const html = renderToStaticMarkup(
      createElement(ListToolbar, {
        rapat: true,
        chips: "[chips]",
        summary: "12 pegawai",
        search: { label: "Cari", onSubmit: () => {} },
      }),
    );
    expect(html).toContain('role="search"');
    expect(html).toContain("border-t");
  });
});
