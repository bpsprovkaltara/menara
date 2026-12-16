import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  STATUS_AKHIR,
  STATUS_AKTIF,
  bolehMembalasTiket,
  catatanWajib,
  periksaTransisiTiket,
  transisiTersedia,
} from "@/core/services/tiket-transisi";

const dasar = {
  laci: "KONSULTASI",
  jenis: null,
  dari: "TERBUKA",
  ke: "SELESAI",
} as const;

describe("periksaTransisiTiket (R1 konsultasi)", () => {
  it("penjawab boleh menyelesaikan konsultasi terbuka", () => {
    assert.equal(periksaTransisiTiket({ ...dasar, aktor: "PENJAWAB" }), null);
  });

  it("pemilik tidak boleh menandai konsultasi selesai", () => {
    assert.equal(periksaTransisiTiket({ ...dasar, aktor: "PEMILIK" }), "AKTOR");
  });

  it("tanpa aktor ditolak sebagai AKTOR", () => {
    assert.equal(periksaTransisiTiket({ ...dasar, aktor: null }), "AKTOR");
  });

  it("tiket SELESAI tidak punya transisi keluar", () => {
    for (const ke of ["SELESAI", "TERBUKA"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...dasar, dari: "SELESAI", ke, aktor: "PENJAWAB" }),
        "TIKET_DITUTUP",
      );
    }
  });

  it("TERBUKA ke TERBUKA tidak terdaftar", () => {
    assert.equal(
      periksaTransisiTiket({ ...dasar, ke: "TERBUKA", aktor: "PENJAWAB" }),
      "TIDAK_TERDAFTAR",
    );
  });

  it("tidak menerima parameter peran: SUPER_ADMIN tidak punya bypass", () => {
    const tanpaPeran = periksaTransisiTiket({ ...dasar, aktor: "PEMILIK" });
    const denganPeran = periksaTransisiTiket({
      ...dasar,
      aktor: "PEMILIK",
      // @ts-expect-error periksaTransisiTiket sengaja tanpa parameter AppRole
      role: "SUPER_ADMIN",
    });
    assert.equal(denganPeran, tanpaPeran);
  });
});

describe("transisiTersedia dan bolehMembalasTiket", () => {
  it("penjawab melihat SELESAI, pemilik tidak melihat apa pun", () => {
    assert.deepEqual(transisiTersedia("KONSULTASI", null, "TERBUKA", "PENJAWAB"), ["SELESAI"]);
    assert.deepEqual(transisiTersedia("KONSULTASI", null, "TERBUKA", "PEMILIK"), []);
  });

  it("tiket SELESAI tidak punya transisi tersedia", () => {
    assert.deepEqual(transisiTersedia("KONSULTASI", null, "SELESAI", "PENJAWAB"), []);
  });

  it("hanya tiket TERBUKA yang boleh dibalas", () => {
    assert.equal(bolehMembalasTiket("TERBUKA"), true);
    assert.equal(bolehMembalasTiket("SELESAI"), false);
  });

  it("STATUS_AKHIR memuat semua status selain TERBUKA dan DIPROSES", () => {
    assert.deepEqual(
      [...STATUS_AKHIR].sort(),
      ["DIBATALKAN", "DIKABULKAN", "DITERUSKAN", "DITOLAK", "SELESAI"],
    );
  });
});

const permintaan = (jenis: "PERUBAHAN_DATA" | "SALINAN_SK" | "PERMINTAAN_SK") =>
  ({ laci: "PERMINTAAN", jenis, dari: "TERBUKA" }) as const;

describe("periksaTransisiTiket (R2 permintaan)", () => {
  it("PERUBAHAN_DATA: penjawab mengabulkan atau meneruskan dengan catatan", () => {
    for (const ke of ["DIKABULKAN", "DITERUSKAN", "DITOLAK"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), ke, aktor: "PENJAWAB", catatan: "di SIMPEG" }),
        null,
      );
    }
  });

  it("DIKABULKAN, DITERUSKAN, dan DITOLAK tanpa catatan: CATATAN_WAJIB", () => {
    for (const ke of ["DIKABULKAN", "DITERUSKAN", "DITOLAK"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), ke, aktor: "PENJAWAB", catatan: "  " }),
        "CATATAN_WAJIB",
      );
    }
  });

  it("DITERUSKAN hanya untuk PERUBAHAN_DATA; konsultasi dan SALINAN_SK tidak terdaftar", () => {
    assert.equal(
      periksaTransisiTiket({ ...dasar, ke: "DITERUSKAN", aktor: "PENJAWAB", catatan: "x" }),
      "TIDAK_TERDAFTAR",
    );
    assert.equal(
      periksaTransisiTiket({ ...permintaan("SALINAN_SK"), ke: "DITERUSKAN", aktor: "PENJAWAB", catatan: "x" }),
      "TIDAK_TERDAFTAR",
    );
  });

  it("permintaan tidak bisa SELESAI; konsultasi tidak bisa DIKABULKAN", () => {
    assert.equal(
      periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), ke: "SELESAI", aktor: "PENJAWAB" }),
      "TIDAK_TERDAFTAR",
    );
    assert.equal(
      periksaTransisiTiket({ ...dasar, ke: "DIKABULKAN", aktor: "PENJAWAB", catatan: "x" }),
      "TIDAK_TERDAFTAR",
    );
  });

  it("DIBATALKAN hanya oleh pemilik, tanpa catatan wajib", () => {
    assert.equal(
      periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), ke: "DIBATALKAN", aktor: "PEMILIK" }),
      null,
    );
    assert.equal(
      periksaTransisiTiket({ ...permintaan("SALINAN_SK"), ke: "DIBATALKAN", aktor: "PENJAWAB" }),
      "AKTOR",
    );
  });

  it("pemilik tidak mengabulkan atau menolak permintaannya sendiri", () => {
    assert.equal(
      periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), ke: "DITOLAK", aktor: "PEMILIK", catatan: "x" }),
      "AKTOR",
    );
  });

  it("SALINAN_SK DIKABULKAN tanpa catatan, tetapi wajib lampiran petugas", () => {
    const dasarSk = { ...permintaan("SALINAN_SK"), ke: "DIKABULKAN", aktor: "PENJAWAB" } as const;
    assert.equal(periksaTransisiTiket({ ...dasarSk, adaLampiranPetugas: true }), null);
    assert.equal(periksaTransisiTiket({ ...dasarSk, adaLampiranPetugas: false }), "LAMPIRAN_PETUGAS_WAJIB");
    assert.equal(periksaTransisiTiket(dasarSk), "LAMPIRAN_PETUGAS_WAJIB");
  });

  it("PERMINTAAN_SK mengikuti aturan SALINAN_SK: DIKABULKAN wajib lampiran petugas, tanpa catatan", () => {
    const dasar = { ...permintaan("PERMINTAAN_SK"), ke: "DIKABULKAN", aktor: "PENJAWAB" } as const;
    assert.equal(periksaTransisiTiket({ ...dasar, adaLampiranPetugas: true }), null);
    assert.equal(periksaTransisiTiket({ ...dasar, adaLampiranPetugas: false }), "LAMPIRAN_PETUGAS_WAJIB");
    assert.equal(
      periksaTransisiTiket({ ...permintaan("PERMINTAAN_SK"), ke: "DITERUSKAN", aktor: "PENJAWAB", catatan: "x" }),
      "TIDAK_TERDAFTAR",
    );
    assert.deepEqual(transisiTersedia("PERMINTAAN", "PERMINTAAN_SK", "TERBUKA", "PENJAWAB"), ["DIPROSES", "DIKABULKAN", "DITOLAK"]);
    assert.deepEqual(transisiTersedia("PERMINTAAN", "PERMINTAAN_SK", "TERBUKA", "PEMILIK"), ["DIBATALKAN"]);
    assert.equal(catatanWajib("PERMINTAAN", "PERMINTAAN_SK", "DITOLAK"), true);
  });
  it("status akhir permintaan tidak punya transisi keluar", () => {
    for (const dari of ["DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), dari, ke: "DIBATALKAN", aktor: "PEMILIK" }),
        "TIKET_DITUTUP",
      );
    }
  });
});

describe("transisiTersedia (R2)", () => {
  it("penjawab PERUBAHAN_DATA: proses, kabulkan, teruskan, tolak; pemilik: batalkan", () => {
    assert.deepEqual(
      transisiTersedia("PERMINTAAN", "PERUBAHAN_DATA", "TERBUKA", "PENJAWAB"),
      ["DIPROSES", "DIKABULKAN", "DITERUSKAN", "DITOLAK"],
    );
    assert.deepEqual(transisiTersedia("PERMINTAAN", "PERUBAHAN_DATA", "TERBUKA", "PEMILIK"), ["DIBATALKAN"]);
  });

  it("penjawab SALINAN_SK: proses, kabulkan, dan tolak", () => {
    assert.deepEqual(
      transisiTersedia("PERMINTAAN", "SALINAN_SK", "TERBUKA", "PENJAWAB"),
      ["DIPROSES", "DIKABULKAN", "DITOLAK"],
    );
  });

  it("catatanWajib mengikuti tabel", () => {
    assert.equal(catatanWajib("PERMINTAAN", "PERUBAHAN_DATA", "DIKABULKAN"), true);
    assert.equal(catatanWajib("PERMINTAAN", "SALINAN_SK", "DIKABULKAN"), false);
    assert.equal(catatanWajib("PERMINTAAN", "SALINAN_SK", "DITOLAK"), true);
    assert.equal(catatanWajib("KONSULTASI", null, "SELESAI"), false);
  });
});

describe("DIPROSES (surat tugas spec §4)", () => {
  const jenisSemua = ["PERUBAHAN_DATA", "SALINAN_SK", "PERMINTAAN_SK"] as const;

  it("penjawab memindahkan TERBUKA ke DIPROSES tanpa catatan", () => {
    for (const jenis of jenisSemua) {
      assert.equal(
        periksaTransisiTiket({ ...permintaan(jenis), ke: "DIPROSES", aktor: "PENJAWAB" }),
        null,
      );
      assert.equal(catatanWajib("PERMINTAAN", jenis, "DIPROSES"), false);
    }
  });

  it("pemilik tidak dapat memproses; konsultasi tidak mengenal DIPROSES", () => {
    assert.equal(
      periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), ke: "DIPROSES", aktor: "PEMILIK" }),
      "AKTOR",
    );
    assert.equal(
      periksaTransisiTiket({ ...dasar, ke: "DIPROSES", aktor: "PENJAWAB" }),
      "TIDAK_TERDAFTAR",
    );
  });

  it("status akhir penjawab berlaku dari DIPROSES", () => {
    const dariDiproses = (jenis: (typeof jenisSemua)[number]) =>
      ({ ...permintaan(jenis), dari: "DIPROSES" }) as const;
    for (const ke of ["DIKABULKAN", "DITERUSKAN", "DITOLAK"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...dariDiproses("PERUBAHAN_DATA"), ke, aktor: "PENJAWAB", catatan: "x" }),
        null,
      );
    }
    assert.equal(
      periksaTransisiTiket({
        ...dariDiproses("SALINAN_SK"),
        ke: "DIKABULKAN",
        aktor: "PENJAWAB",
        adaLampiranPetugas: true,
      }),
      null,
    );
  });

  it("pemilik membatalkan hanya dari TERBUKA", () => {
    for (const jenis of jenisSemua) {
      assert.equal(
        periksaTransisiTiket({ ...permintaan(jenis), dari: "DIPROSES", ke: "DIBATALKAN", aktor: "PEMILIK" }),
        "TIDAK_TERDAFTAR",
      );
    }
  });

  it("tidak ada DIPROSES ke DIPROSES atau kembali ke TERBUKA", () => {
    for (const ke of ["DIPROSES", "TERBUKA"] as const) {
      assert.equal(
        periksaTransisiTiket({ ...permintaan("PERUBAHAN_DATA"), dari: "DIPROSES", ke, aktor: "PENJAWAB" }),
        "TIDAK_TERDAFTAR",
      );
    }
  });

  it("transisiTersedia mengikuti status asal", () => {
    assert.deepEqual(
      transisiTersedia("PERMINTAAN", "PERUBAHAN_DATA", "DIPROSES", "PENJAWAB"),
      ["DIKABULKAN", "DITERUSKAN", "DITOLAK"],
    );
    assert.deepEqual(transisiTersedia("PERMINTAAN", "PERUBAHAN_DATA", "DIPROSES", "PEMILIK"), []);
    assert.deepEqual(transisiTersedia("PERMINTAAN", "SALINAN_SK", "DIPROSES", "PENJAWAB"), ["DIKABULKAN", "DITOLAK"]);
  });

  it("DIPROSES masih terbuka: dapat dibalas dan bukan status akhir", () => {
    assert.equal(bolehMembalasTiket("DIPROSES"), true);
    assert.equal(STATUS_AKHIR.has("DIPROSES"), false);
    assert.deepEqual([...STATUS_AKTIF], ["TERBUKA", "DIPROSES"]);
  });
});
