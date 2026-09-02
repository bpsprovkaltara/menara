import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  kelompokkanTimUntukCollapse,
  mapMandatTeks,
  normalisasiNamaTim,
  pecahKetuaTimTeks,
  pilihDefinisiTim,
} from "../scripts/migrate-tim-seragam";

describe("normalisasiNamaTim", () => {
  it("trim, collapse spasi, lower", () => {
    assert.equal(normalisasiNamaTim("  TIM   Sosial "), "tim sosial");
  });
});

describe("pecahKetuaTimTeks", () => {
  it("Ketua Tim ISO, IPDS, PEKPPP → tiga nama", () => {
    assert.deepEqual(pecahKetuaTimTeks("Ketua Tim ISO, IPDS, PEKPPP"), [
      "ISO",
      "IPDS",
      "PEKPPP",
    ]);
  });

  it("Ketua Tim Sosial → satu fragmen", () => {
    assert.deepEqual(pecahKetuaTimTeks("Ketua Tim Sosial"), ["Sosial"]);
  });

  it("Ketua Tim Distribusi, PSS → dua nama", () => {
    assert.deepEqual(pecahKetuaTimTeks("Ketua Tim Distribusi, PSS"), [
      "Distribusi",
      "PSS",
    ]);
  });

  it("Ketua Tim Statistik Sosial menjaga spasi fragmen", () => {
    assert.deepEqual(pecahKetuaTimTeks("Ketua Tim Statistik Sosial"), [
      "Statistik Sosial",
    ]);
  });

  it("Garda bukan pola ketua", () => {
    assert.equal(pecahKetuaTimTeks("Garda"), null);
    assert.equal(mapMandatTeks("Garda"), "GARDA");
  });

  it("unmatched teks → null,null", () => {
    assert.equal(pecahKetuaTimTeks("Staf Pengolah Data"), null);
    assert.equal(mapMandatTeks("Staf Pengolah Data"), null);
  });
});

describe("mapMandatTeks", () => {
  it("memetakan 4 mandat katalog", () => {
    assert.equal(mapMandatTeks("PPK"), "PPK");
    assert.equal(mapMandatTeks("Pengelola Aplikasi Internal"), "PENGELOLA_APLIKASI");
    assert.equal(
      mapMandatTeks("Bendahara Pengeluaran"),
      "BENDAHARA_PENGELUARAN",
    );
    assert.equal(mapMandatTeks("  garda  "), "GARDA");
  });
});

describe("kelompokkanTimUntukCollapse", () => {
  it("survivor = createdAt terlama; kunci fungsiTimId::nama dinormalisasi", () => {
    const rencana = kelompokkanTimUntukCollapse([
      {
        id: "baru",
        fungsiTimId: "f-sosial",
        nama: "Tim Sosial",
        createdAt: new Date("2024-06-01"),
      },
      {
        id: "lama",
        fungsiTimId: "f-sosial",
        nama: "  TIM   sosial ",
        createdAt: new Date("2024-01-01"),
      },
      {
        id: "beda-fungsi",
        fungsiTimId: null,
        nama: "Tim Sosial",
        createdAt: new Date("2023-01-01"),
      },
    ]);
    assert.deepEqual(rencana, [
      {
        survivorId: "lama",
        absorbedIds: ["baru"],
        kunci: "f-sosial::tim sosial",
      },
    ]);
  });

  it("grup beranggota satu tidak di-collapse", () => {
    assert.deepEqual(
      kelompokkanTimUntukCollapse([
        {
          id: "satu",
          fungsiTimId: null,
          nama: "Tim Unik",
          createdAt: new Date("2024-01-01"),
        },
      ]),
      [],
    );
  });
});

describe("pilihDefinisiTim", () => {
  const tims = [
    { id: "sosial", nama: "Tim Sosial" },
    { id: "statistik", nama: "Tim Statistik Sosial" },
    { id: "iso", nama: "Tim ISO" },
  ];

  it("lebih suka 'Tim {fragmen}' daripada akhiran yang lebih panjang", () => {
    assert.equal(pilihDefinisiTim(tims, "Sosial"), "sosial");
  });

  it("mencocokkan fragmen ISO ke Tim ISO", () => {
    assert.equal(pilihDefinisiTim(tims, "ISO"), "iso");
  });

  it("null bila tidak ada yang cocok", () => {
    assert.equal(pilihDefinisiTim(tims, "Neraca"), null);
  });
});
