import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  adaPembacaTiketProvinsi,
  bolehMelihatTiket,
  bolehMenjawabTiket,
  gerbangAntrean,
  tetapkanJalurTiket,
  type GerbangTerbuka,
  type KonteksGerbang,
  type PembacaTiket,
  type TiketRingkas,
} from "../src/core/services/gerbang-layanan";

const kabupaten: KonteksGerbang = {
  jenisSatker: "KABUPATEN",
  petugasLayanan: [],
};

describe("gerbangAntrean", () => {
  it("tanpa petugas yang berlaku gerbang tertutup dengan alasan PETUGAS_KOSONG", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        petugasLayanan: [{ pegawaiId: "berakhir", berlaku: false }],
      }),
      { terbuka: false, alasan: "PETUGAS_KOSONG", petugas: [] },
    );
    assert.deepEqual(gerbangAntrean(kabupaten), {
      terbuka: false,
      alasan: "PETUGAS_KOSONG",
      petugas: [],
    });
  });

  it("kabupaten/kota dijawab petugas yang berlaku, tanpa duplikat", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        jenisSatker: "KOTA",
        petugasLayanan: [
          { pegawaiId: "ptg", berlaku: true },
          { pegawaiId: "ptg", berlaku: true },
          { pegawaiId: "berakhir", berlaku: false },
        ],
      }),
      {
        terbuka: true,
        petugas: [{ pegawaiId: "ptg", kapasitas: "PETUGAS_LAYANAN" }],
      },
    );
  });

  it("provinsi memakai aturan yang sama", () => {
    assert.deepEqual(
      gerbangAntrean({
        jenisSatker: "PROVINSI",
        petugasLayanan: [
          { pegawaiId: "anggota", berlaku: true },
          { pegawaiId: "keluar", berlaku: false },
        ],
      }),
      {
        terbuka: true,
        petugas: [{ pegawaiId: "anggota", kapasitas: "PETUGAS_LAYANAN" }],
      },
    );
    assert.deepEqual(
      gerbangAntrean({
        jenisSatker: "PROVINSI",
        petugasLayanan: [{ pegawaiId: "keluar", berlaku: false }],
      }),
      { terbuka: false, alasan: "PETUGAS_KOSONG", petugas: [] },
    );
  });
});

const gerbangKab: GerbangTerbuka = {
  terbuka: true,
  petugas: [{ pegawaiId: "kasub", kapasitas: "PETUGAS_LAYANAN" }],
};
const gerbangProv: GerbangTerbuka = {
  terbuka: true,
  petugas: [{ pegawaiId: "anggota-sdm", kapasitas: "PETUGAS_LAYANAN" }],
};

function pembaca(sebagian: Partial<PembacaTiket>): PembacaTiket {
  return {
    pegawaiId: null,
    adminProvinsi: false,
    superAdmin: false,
    kepalaSatker: false,
    kepalaBagianUmum: false,
    ...sebagian,
  };
}

const tiketKab = tetapkanJalurTiket({
  pemilikPegawaiId: "pegawai-kab",
  kirimKeProvinsi: false,
  gerbang: gerbangKab,
});
const tiketKabKeProvinsi = tetapkanJalurTiket({
  pemilikPegawaiId: "pegawai-kab",
  kirimKeProvinsi: true,
  gerbang: gerbangKab,
});
const adminProv = pembaca({ adminProvinsi: true, pegawaiId: "admin-prov" });

describe("tetapkanJalurTiket", () => {
  it("tiket biasa berjalur satuan kerja tanpa pengecualian", () => {
    assert.deepEqual(tiketKab, {
      pemilikPegawaiId: "pegawai-kab",
      jalur: "SATKER",
      dikecualikanPegawaiIds: [],
    });
  });

  it("kirim ke provinsi mencatat petugas saat ini sebagai dikecualikan", () => {
    assert.deepEqual(tiketKabKeProvinsi, {
      pemilikPegawaiId: "pegawai-kab",
      jalur: "PROVINSI",
      dikecualikanPegawaiIds: ["kasub"],
    });
  });

  it("tiket milik petugas otomatis ke provinsi", () => {
    assert.deepEqual(
      tetapkanJalurTiket({
        pemilikPegawaiId: "kasub",
        kirimKeProvinsi: false,
        gerbang: gerbangKab,
      }),
      {
        pemilikPegawaiId: "kasub",
        jalur: "PROVINSI",
        dikecualikanPegawaiIds: ["kasub"],
      },
    );
  });
});

describe("bolehMelihatTiket dan bolehMenjawabTiket", () => {
  it("pemilik melihat dan tidak menjawab tiketnya; orang lain tidak melihat", () => {
    const pemilik = pembaca({ pegawaiId: "pegawai-kab" });
    for (const tiket of [tiketKab, tiketKabKeProvinsi]) {
      assert.equal(bolehMelihatTiket(tiket, pemilik, gerbangKab), true);
      assert.equal(bolehMenjawabTiket(tiket, pemilik, gerbangKab), false);
    }
    assert.equal(
      bolehMelihatTiket(
        tiketKab,
        pembaca({ pegawaiId: "orang-lain" }),
        gerbangKab,
      ),
      false,
    );
  });

  it("pemilik yang ADMIN provinsi tetap tidak menjawab tiket provinsinya", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "admin-prov",
      kirimKeProvinsi: true,
      gerbang: gerbangProv,
    });
    assert.equal(bolehMenjawabTiket(tiket, adminProv, gerbangProv), false);
  });

  it("jalur satuan kerja: petugas menjawab, ADMIN provinsi hanya melihat, ADMIN kabupaten tidak melihat", () => {
    const kasub = pembaca({ pegawaiId: "kasub" });
    const adminKab = pembaca({ pegawaiId: "admin-kab" });
    assert.equal(bolehMelihatTiket(tiketKab, kasub, gerbangKab), true);
    assert.equal(bolehMenjawabTiket(tiketKab, kasub, gerbangKab), true);
    assert.equal(bolehMelihatTiket(tiketKab, adminProv, gerbangKab), true);
    assert.equal(bolehMenjawabTiket(tiketKab, adminProv, gerbangKab), false);
    assert.equal(bolehMelihatTiket(tiketKab, adminKab, gerbangKab), false);
  });

  it("kepala satuan kerja, kepala bagian umum, dan super admin tertutup walau ADMIN provinsi", () => {
    for (const orang of [
      pembaca({
        kepalaSatker: true,
        adminProvinsi: true,
        pegawaiId: "kepala-bps",
      }),
      pembaca({
        kepalaBagianUmum: true,
        adminProvinsi: true,
        pegawaiId: "kabag",
      }),
      pembaca({
        superAdmin: true,
        adminProvinsi: true,
        pegawaiId: "super",
      }),
    ]) {
      for (const tiket of [tiketKab, tiketKabKeProvinsi]) {
        assert.equal(bolehMelihatTiket(tiket, orang, gerbangKab), false);
        assert.equal(bolehMenjawabTiket(tiket, orang, gerbangKab), false);
      }
    }
  });

  it("jalur provinsi: tersembunyi dari kepala subbagian, dijawab ADMIN provinsi termasuk anggota Tim SDM", () => {
    const kasub = pembaca({ pegawaiId: "kasub" });
    const anggotaSdm = pembaca({
      adminProvinsi: true,
      pegawaiId: "anggota-sdm",
    });
    assert.equal(
      bolehMelihatTiket(tiketKabKeProvinsi, kasub, gerbangKab),
      false,
    );
    assert.equal(
      bolehMenjawabTiket(tiketKabKeProvinsi, kasub, gerbangKab),
      false,
    );
    assert.equal(
      bolehMelihatTiket(tiketKabKeProvinsi, adminProv, gerbangKab),
      true,
    );
    assert.equal(
      bolehMenjawabTiket(tiketKabKeProvinsi, adminProv, gerbangKab),
      true,
    );
    assert.equal(
      bolehMelihatTiket(tiketKabKeProvinsi, anggotaSdm, gerbangKab),
      true,
    );
  });

  it("tiket milik kepala subbagian dijawab ADMIN provinsi, bukan dirinya", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "kasub",
      kirimKeProvinsi: false,
      gerbang: gerbangKab,
    });
    assert.equal(
      bolehMenjawabTiket(tiket, pembaca({ pegawaiId: "kasub" }), gerbangKab),
      false,
    );
    assert.equal(bolehMenjawabTiket(tiket, adminProv, gerbangKab), true);
  });

  it("petugas yang dikecualikan tetap tertutup setelah pindah menjadi ADMIN provinsi", () => {
    const tiket: TiketRingkas = {
      pemilikPegawaiId: "pegawai-kab",
      jalur: "PROVINSI",
      dikecualikanPegawaiIds: ["kasub-lama"],
    };
    const gerbangSekarang: GerbangTerbuka = {
      terbuka: true,
      petugas: [
        { pegawaiId: "kasub-baru", kapasitas: "PETUGAS_LAYANAN" },
      ],
    };
    const kasubLama = pembaca({
      adminProvinsi: true,
      pegawaiId: "kasub-lama",
    });
    assert.equal(bolehMelihatTiket(tiket, kasubLama, gerbangSekarang), false);
    assert.equal(bolehMenjawabTiket(tiket, kasubLama, gerbangSekarang), false);
  });

  it("petugas yang masuk setelah tiket dibuat juga tertutup", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "pegawai-prov",
      kirimKeProvinsi: true,
      gerbang: gerbangProv,
    });
    const gerbangSekarang: GerbangTerbuka = {
      terbuka: true,
      petugas: [
        ...gerbangProv.petugas,
        { pegawaiId: "anggota-baru", kapasitas: "PETUGAS_LAYANAN" },
      ],
    };
    const anggotaBaru = pembaca({
      adminProvinsi: true,
      pegawaiId: "anggota-baru",
    });
    assert.equal(bolehMelihatTiket(tiket, anggotaBaru, gerbangSekarang), false);
    assert.equal(bolehMelihatTiket(tiket, adminProv, gerbangSekarang), true);
  });
});

describe("adaPembacaTiketProvinsi", () => {
  it("lolos bila ada ADMIN provinsi di luar Tim SDM", () => {
    assert.equal(
      adaPembacaTiketProvinsi(
        [pembaca({ adminProvinsi: true, pegawaiId: "anggota-sdm" }), adminProv],
        gerbangProv,
      ),
      true,
    );
  });

  it("gagal bila kandidat hanya anggota Tim SDM, kepala, atau bukan ADMIN provinsi", () => {
    assert.equal(
      adaPembacaTiketProvinsi(
        [
          pembaca({ adminProvinsi: true, pegawaiId: "anggota-sdm" }),
          pembaca({
            adminProvinsi: true,
            kepalaBagianUmum: true,
            pegawaiId: "kabag",
          }),
          pembaca({ adminProvinsi: false, pegawaiId: "admin-kab" }),
          pembaca({ adminProvinsi: false, pegawaiId: null }),
        ],
        gerbangProv,
      ),
      false,
    );
  });
});
