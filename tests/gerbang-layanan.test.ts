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
  jabatanKepalaSubbagianTerdata: true,
  pemangkuSubbagian: [],
  anggotaTimSdm: [],
};

describe("gerbangAntrean", () => {
  it("kabupaten tanpa pemangku aktif tertutup, anggota Tim SDM tidak mengisi", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        pemangkuSubbagian: [{ pegawaiId: "kasub-cuti", aktif: false }],
        anggotaTimSdm: [{ pegawaiId: "anggota-sdm", berlaku: true }],
      }),
      { terbuka: false, alasan: "KEPALA_SUBBAGIAN_KOSONG", petugas: [] },
    );
  });

  it("kabupaten tertutup bila jabatan Kepala Subbagian Umum tidak terdata", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        jabatanKepalaSubbagianTerdata: false,
        pemangkuSubbagian: [{ pegawaiId: "kasub", aktif: true }],
      }),
      {
        terbuka: false,
        alasan: "JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA",
        petugas: [],
      },
    );
  });

  it("kota dijawab pemangku aktif, tanpa duplikat", () => {
    assert.deepEqual(
      gerbangAntrean({
        ...kabupaten,
        jenisSatker: "KOTA",
        pemangkuSubbagian: [
          { pegawaiId: "kasub", aktif: true },
          { pegawaiId: "kasub", aktif: true },
          { pegawaiId: "nonaktif", aktif: false },
        ],
      }),
      {
        terbuka: true,
        petugas: [{ pegawaiId: "kasub", kapasitas: "KEPALA_SUBBAGIAN_UMUM" }],
      },
    );
  });

  it("provinsi terbuka bila ada anggota berlaku, tanpa ketua, walau katalog tidak lengkap", () => {
    assert.deepEqual(
      gerbangAntrean({
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianTerdata: false,
        pemangkuSubbagian: [{ pegawaiId: "kasub-salah-tempat", aktif: true }],
        anggotaTimSdm: [
          { pegawaiId: "anggota", berlaku: true },
          { pegawaiId: "keluar", berlaku: false },
        ],
      }),
      {
        terbuka: true,
        petugas: [{ pegawaiId: "anggota", kapasitas: "ANGGOTA_TIM_SDM" }],
      },
    );
  });

  it("provinsi tanpa anggota berlaku tertutup", () => {
    assert.deepEqual(
      gerbangAntrean({
        jenisSatker: "PROVINSI",
        jabatanKepalaSubbagianTerdata: true,
        pemangkuSubbagian: [{ pegawaiId: "kasub", aktif: true }],
        anggotaTimSdm: [{ pegawaiId: "keluar", berlaku: false }],
      }),
      { terbuka: false, alasan: "TIM_SDM_KOSONG", petugas: [] },
    );
  });
});

const gerbangKab: GerbangTerbuka = {
  terbuka: true,
  petugas: [{ pegawaiId: "kasub", kapasitas: "KEPALA_SUBBAGIAN_UMUM" }],
};
const gerbangProv: GerbangTerbuka = {
  terbuka: true,
  petugas: [{ pegawaiId: "anggota-sdm", kapasitas: "ANGGOTA_TIM_SDM" }],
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
        { pegawaiId: "kasub-baru", kapasitas: "KEPALA_SUBBAGIAN_UMUM" },
      ],
    };
    const kasubLama = pembaca({
      adminProvinsi: true,
      pegawaiId: "kasub-lama",
    });
    assert.equal(bolehMelihatTiket(tiket, kasubLama, gerbangSekarang), false);
    assert.equal(bolehMenjawabTiket(tiket, kasubLama, gerbangSekarang), false);
  });

  it("anggota Tim SDM yang masuk setelah tiket dibuat juga tertutup", () => {
    const tiket = tetapkanJalurTiket({
      pemilikPegawaiId: "pegawai-prov",
      kirimKeProvinsi: true,
      gerbang: gerbangProv,
    });
    const gerbangSekarang: GerbangTerbuka = {
      terbuka: true,
      petugas: [
        ...gerbangProv.petugas,
        { pegawaiId: "anggota-baru", kapasitas: "ANGGOTA_TIM_SDM" },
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
