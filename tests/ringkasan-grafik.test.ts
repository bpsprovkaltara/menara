/**
 * Builder option grafik halaman ringkasan (Kenaikan Pangkat, Mutasi) dan
 * helper tema bersama: murni, tanpa DOM/ECharts runtime.
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  escapeHtml,
  fmtAngka,
  garisBantu,
  garisReferensi,
  gradienBatang,
  isiTooltip,
  tooltipMenara,
  type ChartTokens,
} from "../src/presentation/components/charts/chart-theme";
import { hslUntukECharts } from "../src/presentation/components/charts/chart-color";
import {
  buildDistribusiBulanOption,
  kumulatifBulanan,
  ringkasDistribusiBulan,
} from "../src/app/(dashboard)/kenaikan-pangkat/distribusi-bulan-option";
import { buildSebaranSkorOption, kelompokkanSkor, median } from "../src/app/(dashboard)/mutasi/sebaran-skor-option";
import {
  buildAlurPegawaiOption,
  buildSelisihSatkerOption,
  labelDuaBaris,
} from "../src/app/(dashboard)/perencanaan/grafik-perencanaan-option";
import { buildTopSkorOption, potongNama } from "../src/app/(dashboard)/mutasi/top-skor-option";
import type { RankingBaris } from "../src/core/use-cases/kelayakan/RankingKelayakan";

const NAVY = "211 58% 24%";
const AMBER = "38 92% 50%";

const tokens: ChartTokens = {
  seri: ["hsl(211,58%,24%)", "hsl(38,92%,50%)", "hsl(173,58%,39%)", "hsl(12,76%,61%)", "hsl(197,37%,24%)"],
  teks: "hsl(210,50%,10%)",
  teksSekunder: "hsl(210,15%,45%)",
  teksTersier: "hsl(210,15%,55%)",
  garis: "hsl(30,20%,88%)",
  permukaan: "hsl(0,0%,100%)",
  permukaanCekung: "hsl(30,29%,94%)",
  terakota: "hsl(15,79%,34%)",
  navyTriplet: NAVY,
  amberTriplet: AMBER,
  font: "IBM Plex Sans",
};

type Item = { value: number; itemStyle: { color: string; borderRadius?: number[] }; label: { show: boolean; formatter?: string } };
type Fmt = (p: unknown) => string;

describe("tema grafik", () => {
  it("hslUntukECharts memakai sintaks koma yang dibaca zrender", () => {
    assert.equal(hslUntukECharts(NAVY), "hsl(211,58%,24%)");
    assert.equal(hslUntukECharts(NAVY, 0.5), "hsla(211,58%,24%,0.5)");
  });

  it("escapeHtml menetralkan markup dan kutip", () => {
    assert.equal(escapeHtml(`<b onclick="x">A&B's</b>`), "&lt;b onclick=&quot;x&quot;&gt;A&amp;B&#39;s&lt;/b&gt;");
  });

  it("isiTooltip meng-escape judul, label, nilai, dan catatan", () => {
    const html = isiTooltip("<img src=x>", [{ warna: "red", label: "<i>", nilai: "<u>" }], "<s>");
    assert.ok(!html.includes("<img"));
    assert.ok(!html.includes("<i>"));
    assert.ok(html.includes("&lt;img src=x&gt;"));
    assert.ok(html.includes("&lt;s&gt;"));
  });

  it("tooltip berlatar kartu putih, border halus, font aplikasi", () => {
    const t = tooltipMenara(tokens);
    assert.equal(t.backgroundColor, tokens.permukaan);
    assert.equal(t.borderColor, tokens.garis);
    assert.equal((t.textStyle as { fontFamily: string }).fontFamily, "IBM Plex Sans");
  });

  it("gradien batang: vertikal dari atas, horizontal ke kanan, ujung pekat", () => {
    const v = gradienBatang(NAVY, "vertikal");
    assert.deepEqual([v.x2, v.y2], [0, 1]);
    assert.equal(v.colorStops[0]!.color, "hsl(211,58%,24%)");
    const h = gradienBatang(NAVY, "horizontal");
    assert.deepEqual([h.x2, h.y2], [1, 0]);
    assert.equal(h.colorStops[1]!.color, "hsl(211,58%,24%)");
  });

  it("fmtAngka memakai koma desimal Indonesia", () => {
    assert.equal(fmtAngka(12.25, 1), "12,3");
    assert.equal(fmtAngka(1500), "1.500");
  });

  it("garis bantu solid hairline; garis referensi putus-putus berwarna teks sekunder", () => {
    assert.deepEqual(garisBantu(tokens).lineStyle, { color: tokens.garis, width: 1, type: "solid" });
    const ref = garisReferensi(tokens, "Rata-rata 5");
    assert.equal(ref.lineStyle.color, tokens.teksSekunder);
    assert.deepEqual(ref.lineStyle.type, [6, 4]);
    assert.equal(ref.label.formatter, "Rata-rata 5");
  });
});

describe("distribusi bulan kenaikan pangkat", () => {
  const counts = [0, 2, 5, 1, 0, 0, 0, 0, 0, 0, 3, 0];

  it("kolom per bulan dan garis kumulatif pada satu sumbu", () => {
    const opt = buildDistribusiBulanOption(counts, 2027, tokens);
    const seri = opt.series as { type: string; data: Item[] }[];
    assert.deepEqual(seri.map((x) => x.type), ["bar", "line"]);
    assert.deepEqual(seri[1]!.data.map((d) => d.value), kumulatifBulanan(counts));
    assert.ok(!Array.isArray(opt.yAxis));
  });

  it("hanya kolom puncak dan ujung garis kumulatif yang berlabel", () => {
    const seri = buildDistribusiBulanOption(counts, 2027, tokens).series as { data: Item[] }[];
    assert.deepEqual(
      seri[0]!.data.map((d, i) => (d.label.show ? i : -1)).filter((i) => i >= 0),
      [2],
    );
    assert.deepEqual(
      seri[1]!.data.map((d, i) => (d.label.show ? i : -1)).filter((i) => i >= 0),
      [11],
    );
  });

  it("kolom membulat 4 px di ujung data, persegi di garis dasar", () => {
    const seri = buildDistribusiBulanOption(counts, 2027, tokens).series as { data: Item[] }[];
    assert.deepEqual(seri[0]!.data[1]!.itemStyle.borderRadius, [4, 4, 0, 0]);
  });

  it("tooltip menyebut bulan, jumlah bulan itu, kumulatif, dan bulan tersibuk", () => {
    const fmt = (buildDistribusiBulanOption(counts, 2027, tokens).tooltip as { formatter: Fmt }).formatter;
    const html = fmt([{ dataIndex: 2 }]);
    assert.ok(html.includes("Maret 2027"));
    assert.ok(html.includes("5 pegawai"));
    assert.ok(html.includes("7 pegawai"));
    assert.ok(html.includes("Bulan tersibuk"));
  });

  it("ringkasan aria menyebut total dan bulan terbanyak", () => {
    assert.equal(
      ringkasDistribusiBulan(counts, 2027),
      "11 pegawai diproyeksikan naik pangkat pada 2027; terbanyak Maret (5).",
    );
    assert.equal(ringkasDistribusiBulan(Array(12).fill(0), 2027), "Belum ada proyeksi kenaikan pangkat pada 2027.");
  });
});

describe("top skor mutasi (lollipop)", () => {
  const baris = (rank: number, nama: string, totalPoin: number): RankingBaris => ({
    rank,
    pegawaiId: `pg-${rank}`,
    namaLengkap: nama,
    nip: `19900101201501100${rank}`,
    jabatan: "Statistisi Ahli Pertama",
    unitKerja: "BPS Provinsi",
    keterangan: null,
    totalPoin,
  });
  const top = [
    baris(1, "Sari Dewi", 90),
    baris(2, "Budi Santoso", 70),
    baris(3, "Rina", 65),
    baris(4, "<script>alert(1)</script>", 40),
  ];

  it("lencana peringkat 1–3 berwarna podium, netral setelahnya; nama bisa dipendekkan", () => {
    const label = (buildTopSkorOption(top, 66.2, tokens).yAxis as { data: string[] }).data;
    assert.equal(label[0], "{r1|1} {nama|Sari Dewi}");
    assert.ok(label[2]!.startsWith("{r3|3}"));
    assert.ok(label[3]!.startsWith("{rn|4}"));
    const sempit = (buildTopSkorOption(top, 66.2, tokens, { panjangNama: 8 }).yAxis as { data: string[] }).data;
    assert.equal(sempit[1], "{r2|2} {nama|Budi Sa…}");
  });

  it("tangkai 2 px dan kepala titik; hanya rank 1 amber; garis rata-rata berlabel", () => {
    const opt = buildTopSkorOption(top, 66.2, tokens);
    const [tangkai, kepala] = opt.series as {
      type: string;
      barWidth?: number;
      data: { value: unknown; itemStyle: { color: string } }[];
      markLine?: { data: { xAxis: number }[]; label: { formatter: string } };
    }[];
    assert.equal(tangkai!.type, "bar");
    assert.equal(tangkai!.barWidth, 2);
    assert.equal(kepala!.type, "scatter");
    assert.equal(kepala!.data[0]!.itemStyle.color, tokens.seri[1]);
    assert.equal(kepala!.data[1]!.itemStyle.color, tokens.seri[0]);
    assert.deepEqual(kepala!.data[0]!.value, [90, "{r1|1} {nama|Sari Dewi}"]);
    assert.equal(tangkai!.markLine!.data[0]!.xAxis, 66.2);
    assert.equal(tangkai!.markLine!.label.formatter, "Rata-rata 66,2");
  });

  it("tooltip meng-escape nama dan menyebut selisih terhadap rata-rata", () => {
    const fmt = (buildTopSkorOption(top, 66.2, tokens).tooltip as { formatter: Fmt }).formatter;
    const html = fmt({ dataIndex: 3 });
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(html.includes("−26,2"));
    assert.ok(fmt({ dataIndex: 0 }).includes("+23,8"));
  });

  it("potongNama memotong dengan elipsis dan membuang sintaks rich text", () => {
    assert.equal(potongNama("Nama|Dengan{Kurung}"), "NamaDenganKurung");
    assert.equal(potongNama("Abcdefghijklmnopqrstuvwxyz", 10), "Abcdefghi…");
    assert.equal(potongNama("Pendek"), "Pendek");
  });
});

describe("sebaran skor mutasi", () => {
  it("rentang 5 poin dari nol, rentang kosong di tengah tetap ada", () => {
    const r = kelompokkanSkor([1, 3, 12, 14, 26]);
    assert.deepEqual(r.map((x) => [x.dari, x.jumlah]), [[0, 2], [5, 0], [10, 2], [15, 0], [20, 0], [25, 1]]);
    assert.deepEqual(kelompokkanSkor([]), []);
  });

  it("rentang teratas amber, lainnya navy; tooltip menandai rentang rata-rata", () => {
    const r = kelompokkanSkor([1, 3, 12, 14, 26]);
    const opt = buildSebaranSkorOption(r, 11.2, tokens);
    const data = (opt.series as { data: Item[] }[])[0]!.data;
    assert.equal(data[5]!.itemStyle.color, tokens.seri[1]);
    assert.equal(data[0]!.itemStyle.color, tokens.seri[0]);
    const fmt = (opt.tooltip as { formatter: Fmt }).formatter;
    assert.ok(fmt([{ dataIndex: 2 }]).includes("Rata-rata 11,2 ada di rentang ini"));
    assert.ok(fmt([{ dataIndex: 2 }]).includes("10–14 poin"));
  });
});

describe("median", () => {
  it("ganjil, genap, dan kosong", () => {
    assert.equal(median([1, 3, 9]), 3);
    assert.equal(median([1, 3, 9, 11]), 6);
    assert.equal(median([]), 0);
  });
});

describe("grafik perencanaan", () => {
  it("label sumbu air terjun dipendekkan di kartu sempit", () => {
    const langkah = [
      { label: "Pegawai aktif", jenis: "total" as const, nilai: 10, dasar: 0 },
      { label: "Mengisi formasi", jenis: "total" as const, nilai: 8, dasar: 0 },
    ];
    const biasa = (buildAlurPegawaiOption(langkah, 12, tokens).xAxis as { data: string[] }).data;
    const ringkas = (buildAlurPegawaiOption(langkah, 12, tokens, { ringkas: true }).xAxis as { data: string[] }).data;
    assert.deepEqual(biasa, ["Pegawai\naktif", "Mengisi\nformasi"]);
    assert.deepEqual(ringkas, ["Aktif", "Formasi"]);
  });

  it("labelDuaBaris menurunkan kata terakhir", () => {
    assert.equal(labelDuaBaris("Pegawai aktif"), "Pegawai\naktif");
    assert.equal(labelDuaBaris("Konflik"), "Konflik");
  });

  it("air terjun: pangkal transparan bertumpuk di bawah nilai; label kebocoran bertanda minus; garis kebutuhan", () => {
    const langkah = [
      { label: "Pegawai aktif", jenis: "total" as const, nilai: 10, dasar: 0 },
      { label: "Tugas belajar", jenis: "kurang" as const, nilai: 2, dasar: 8 },
      { label: "Pegawai tersedia", jenis: "total" as const, nilai: 8, dasar: 0 },
    ];
    const opt = buildAlurPegawaiOption(langkah, 12, tokens);
    const [dasar, nilai] = opt.series as {
      stack: string;
      itemStyle?: { color: string };
      data: (number | Item)[];
      markLine?: { data: { yAxis: number }[] };
    }[];
    assert.equal(dasar!.stack, nilai!.stack);
    assert.equal(dasar!.itemStyle!.color, "transparent");
    assert.deepEqual(dasar!.data, [0, 8, 0]);
    assert.equal((nilai!.data[1] as Item).label.formatter, "−2");
    assert.equal((nilai!.data[1] as Item).itemStyle.color, tokens.seri[3]);
    assert.equal(nilai!.markLine!.data[0]!.yAxis, 12);
  });

  it("divergen: kekurangan coral ke kanan, kelebihan teal ke kiri, sumbu simetris", () => {
    const opt = buildSelisihSatkerOption(
      [
        { satkerId: "a", label: "Bulungan", selisih: 4 },
        { satkerId: "b", label: "Tarakan", selisih: -2 },
      ],
      tokens,
    );
    const data = (opt.series as { data: Item[] }[])[0]!.data;
    assert.equal(data[0]!.itemStyle.color, tokens.seri[3]);
    assert.equal(data[1]!.itemStyle.color, tokens.seri[2]);
    assert.equal(data[0]!.label.formatter, "+4");
    assert.equal(data[1]!.label.formatter, "−2");
    const x = opt.xAxis as { min: number; max: number };
    assert.deepEqual([x.min, x.max], [-4, 4]);
  });
});
