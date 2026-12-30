import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  hitungRantaiRekonsiliasi,
  ringkasHeadlineAbk,
  ringkasKomposisiFormasi,
  blokKursiKebutuhan,
  langkahAlurPegawai,
  selisihPerSatker,
  type RantaiTotal,
} from "../src/app/(dashboard)/perencanaan/abk-presenters";

/** Total ABK dengan invarian rantai terpenuhi: aktif = tersedia + TB + status;
    tersedia = terpetakan + belum + konflik. */
function total(over: Partial<RantaiTotal> = {}): RantaiTotal {
  const base: RantaiTotal = {
    pegawaiAktif: 198,
    pegawaiTersedia: 186,
    terpetakanFormasi: 172,
    belumTerpetakan: 10,
    konflik: 4,
    tugasBelajar: 8,
    statusTidakLengkap: 4,
    kebutuhan: 198,
    selisihRiil: 12,
    selisih: 26,
  };
  return { ...base, ...over };
}

describe("hitungRantaiRekonsiliasi", () => {
  it("tiga tahap dari kepala pegawai ke kursi formasi, urut aktif → tersedia → terpetakan", () => {
    const r = hitungRantaiRekonsiliasi(total());
    assert.deepEqual(
      r.tahap.map((t) => [t.kode, t.nilai]),
      [
        ["aktif", 198],
        ["tersedia", 186],
        ["terpetakan", 172],
      ],
    );
  });

  it("empat luruh, tiap satu membawa status Peta Jabatan dan tahap yang bocor", () => {
    const r = hitungRantaiRekonsiliasi(total());
    assert.deepEqual(
      r.luruh.map((l) => [l.status, l.nilai, l.antara]),
      [
        ["TUGAS_BELAJAR", 8, "aktif-tersedia"],
        ["STATUS_TIDAK_LENGKAP", 4, "aktif-tersedia"],
        ["BELUM_TERPETAKAN", 10, "tersedia-terpetakan"],
        ["KONFLIK", 4, "tersedia-terpetakan"],
      ],
    );
  });

  it("luruh aktif→tersedia menjumlah selisih tahap pertama; tersedia→terpetakan menjumlah tahap kedua", () => {
    const r = hitungRantaiRekonsiliasi(total());
    const [aktif, tersedia, terpetakan] = r.tahap.map((t) => t.nilai);
    const luruh1 = r.luruh
      .filter((l) => l.antara === "aktif-tersedia")
      .reduce((s, l) => s + l.nilai, 0);
    const luruh2 = r.luruh
      .filter((l) => l.antara === "tersedia-terpetakan")
      .reduce((s, l) => s + l.nilai, 0);
    assert.equal(aktif - tersedia, luruh1);
    assert.equal(tersedia - terpetakan, luruh2);
  });

  it("kaki rantai: kebutuhan, gap satker (selisihRiil), gap formasi (selisihAktual)", () => {
    const r = hitungRantaiRekonsiliasi(total());
    assert.equal(r.kebutuhan, 198);
    assert.equal(r.gapSatker, 12);
    assert.equal(r.gapFormasi, 26);
  });

  it("semua bucket nol → rantai datar, luruh semua nol, gap dari total", () => {
    const r = hitungRantaiRekonsiliasi(
      total({
        pegawaiAktif: 0,
        pegawaiTersedia: 0,
        terpetakanFormasi: 0,
        belumTerpetakan: 0,
        konflik: 0,
        tugasBelajar: 0,
        statusTidakLengkap: 0,
        kebutuhan: 40,
        selisihRiil: 40,
        selisih: 40,
      }),
    );
    assert.deepEqual(r.tahap.map((t) => t.nilai), [0, 0, 0]);
    assert.ok(r.luruh.every((l) => l.nilai === 0));
    assert.equal(r.gapSatker, 40);
  });

  it("kelebihan pegawai: gap satker negatif diteruskan apa adanya, bukan dipangkas ke nol", () => {
    const r = hitungRantaiRekonsiliasi(
      total({ pegawaiTersedia: 210, kebutuhan: 190, selisihRiil: -20, selisih: -8 }),
    );
    assert.equal(r.gapSatker, -20);
    assert.equal(r.gapFormasi, -8);
  });
});

describe("ringkasHeadlineAbk", () => {
  it("ada kekurangan → nada kekurangan, sebut total pegawai, jumlah satker, dan satker terbesar", () => {
    const h = ringkasHeadlineAbk(
      [
        { satkerNama: "BPS Nunukan", selisihRiil: 11 },
        { satkerNama: "BPS Malinau", selisihRiil: 4 },
        { satkerNama: "BPS Provinsi Kalimantan Utara", selisihRiil: -5 },
      ],
      2026,
    );
    assert.equal(h.nada, "kekurangan");
    assert.equal(
      h.teks,
      "Kekurangan 15 pegawai di 2 satker — terbesar di BPS Nunukan (+11).",
    );
  });

  it("tanpa kekurangan tapi ada kelebihan → nada kelebihan, sebut satker terbanyak", () => {
    const h = ringkasHeadlineAbk(
      [
        { satkerNama: "BPS Provinsi Kalimantan Utara", selisihRiil: -5 },
        { satkerNama: "BPS Tarakan", selisihRiil: -3 },
      ],
      2026,
    );
    assert.equal(h.nada, "kelebihan");
    assert.equal(
      h.teks,
      "Kelebihan 8 pegawai di 2 satker — terbanyak di BPS Provinsi Kalimantan Utara (-5).",
    );
  });

  it("semua satker seimbang → nada seimbang, sebut tahun", () => {
    const h = ringkasHeadlineAbk(
      [{ satkerNama: "BPS Tarakan", selisihRiil: 0 }],
      2027,
    );
    assert.equal(h.nada, "seimbang");
    assert.equal(
      h.teks,
      "Kebutuhan dan ketersediaan pegawai seimbang di seluruh satker tahun 2027.",
    );
  });

  it("baris kosong → nada seimbang, teks tidak menyebut satker", () => {
    const h = ringkasHeadlineAbk([], null);
    assert.equal(h.nada, "seimbang");
    assert.doesNotMatch(h.teks, /satker/i);
  });
});

describe("ringkasKomposisiFormasi", () => {
  it("kekurangan normal: kurang = kebutuhan - tersedia, lebar berjumlah ~100", () => {
    const k = ringkasKomposisiFormasi({
      kebutuhan: 372,
      terpetakanFormasi: 194,
      belumTerpetakan: 0,
      konflik: 0,
      pegawaiTersedia: 194,
    });
    assert.deepEqual(
      k.segmen.map((s) => s.kode),
      ["terpetakan", "belum", "konflik", "kurang"],
    );
    assert.equal(k.segmen[3]!.jumlah, 178);
    assert.equal(k.segmen[0]!.jumlah, 194);
    const jml = k.segmen.reduce((s, x) => s + x.lebarPersen, 0);
    assert.ok(Math.abs(jml - 100) < 1e-6, `lebar total ${jml}`);
  });

  it("belum & konflik non-nol dihitung terpisah", () => {
    const k = ringkasKomposisiFormasi({
      kebutuhan: 100,
      terpetakanFormasi: 60,
      belumTerpetakan: 15,
      konflik: 5,
      pegawaiTersedia: 80,
    });
    assert.deepEqual(
      k.segmen.map((s) => s.jumlah),
      [60, 15, 5, 20],
    );
    const jml = k.segmen.reduce((s, x) => s + x.lebarPersen, 0);
    assert.ok(Math.abs(jml - 100) < 1e-6, `lebar total ${jml}`);
  });

  it("kelebihan pegawai: kurang 0, skala = pegawaiTersedia", () => {
    const k = ringkasKomposisiFormasi({
      kebutuhan: 372,
      terpetakanFormasi: 380,
      belumTerpetakan: 20,
      konflik: 0,
      pegawaiTersedia: 400,
    });
    assert.equal(k.segmen[3]!.jumlah, 0);
    assert.equal(k.segmen[3]!.lebarPersen, 0);
    assert.equal(k.segmen[0]!.lebarPersen, 95);
  });

  it("kebutuhan 0: semua lebar 0, tidak melempar", () => {
    const k = ringkasKomposisiFormasi({
      kebutuhan: 0,
      terpetakanFormasi: 0,
      belumTerpetakan: 0,
      konflik: 0,
      pegawaiTersedia: 0,
    });
    assert.ok(k.segmen.every((s) => s.lebarPersen === 0));
    assert.equal(k.segmen[3]!.jumlah, 0);
  });

  it("label segmen tetap", () => {
    const k = ringkasKomposisiFormasi({
      kebutuhan: 10,
      terpetakanFormasi: 5,
      belumTerpetakan: 0,
      konflik: 0,
      pegawaiTersedia: 5,
    });
    assert.deepEqual(
      k.segmen.map((s) => s.label),
      ["Terpetakan", "Belum terpetakan", "Konflik", "Kurang"],
    );
  });
});

describe("langkahAlurPegawai", () => {
  it("air terjun: aktif → dua kebocoran → tersedia → dua kebocoran → mengisi formasi", () => {
    const l = langkahAlurPegawai(hitungRantaiRekonsiliasi(total()));
    assert.deepEqual(
      l.map((x) => [x.jenis, x.nilai, x.dasar]),
      [
        ["total", 198, 0],
        ["kurang", 8, 190],
        ["kurang", 4, 186],
        ["total", 186, 0],
        ["kurang", 10, 176],
        ["kurang", 4, 172],
        ["total", 172, 0],
      ],
    );
    assert.equal(l[0]!.label, "Pegawai aktif");
    assert.equal(l[6]!.label, "Mengisi formasi");
  });

  it("kebocoran tidak pernah turun di bawah nol walau data tidak konsisten", () => {
    const l = langkahAlurPegawai(
      hitungRantaiRekonsiliasi(total({ pegawaiAktif: 5, tugasBelajar: 9, statusTidakLengkap: 0 })),
    );
    assert.ok(l.every((x) => x.dasar >= 0 && x.nilai >= 0));
    assert.equal(l[1]!.nilai, 5);
  });
});

describe("blokKursiKebutuhan", () => {
  it("segmen nol dibuang, label untuk pembaca, persen dibulatkan", () => {
    const b = blokKursiKebutuhan(
      ringkasKomposisiFormasi({ kebutuhan: 200, terpetakanFormasi: 150, belumTerpetakan: 20, konflik: 0, pegawaiTersedia: 170 }),
    );
    assert.deepEqual(
      b.map((x) => [x.kode, x.label, x.jumlah, x.persen]),
      [
        ["terpetakan", "Terisi formasi", 150, 75],
        ["belum", "Belum terpetakan", 20, 10],
        ["kurang", "Kursi kosong", 30, 15],
      ],
    );
  });
});

describe("selisihPerSatker", () => {
  it("kekurangan terbesar di atas, kelebihan di bawah, label disingkat", () => {
    const s = selisihPerSatker(
      [
        { satkerId: "a", satkerNama: "BPS Kota Tarakan", selisihRiil: -2 },
        { satkerId: "b", satkerNama: "BPS Kabupaten Bulungan", selisihRiil: 5 },
        { satkerId: "c", satkerNama: "BPS Kabupaten Malinau", selisihRiil: 0 },
      ],
      (n) => n.replace(/^BPS (Kabupaten |Kota )/, ""),
    );
    assert.deepEqual(s.map((x) => [x.label, x.selisih]), [["Bulungan", 5], ["Malinau", 0], ["Tarakan", -2]]);
  });
});
