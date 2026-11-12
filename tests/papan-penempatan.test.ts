import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  PapanPenempatan,
  TempatkanPegawaiMassal,
} from "../src/core/use-cases/penugasan-jabatan/PapanPenempatan";
import { AntreanBelumDitempatkan } from "../src/core/use-cases/penugasan-jabatan/AntreanBelumDitempatkan";
import type { IPenugasanJabatanQuery } from "../src/core/repositories/IPenugasanJabatanQuery";
import type {
  IPenempatanMassalTx,
  IPenugasanJabatanStore,
} from "../src/core/repositories/IPenugasanJabatanStore";
import { PrismaPenugasanJabatanStore } from "../src/infrastructure/database/repositories/PrismaPenugasanJabatanStore";
import type { PrismaClient } from "../src/generated/prisma/client";

const asPrisma = (fake: object) => fake as unknown as PrismaClient;

function storePenempatan(over: {
  pegawai?: unknown[];
  formasi?: unknown[];
  onCreate?: (data: unknown) => void;
}): IPenugasanJabatanStore {
  // Pembacaan validasi ikut masuk ke dalam transaksi, jadi fake `tx` harus
  // menyediakan baca pegawai/formasi juga — bukan hanya `createPenugasan`.
  const tx: IPenempatanMassalTx = {
    async findPegawaiUntukPenempatan() {
      return (over.pegawai ?? []) as never;
    },
    async findFormasiUntukPenempatan() {
      return (over.formasi ?? []) as never;
    },
    async createPenugasan(data) {
      over.onCreate?.(data);
    },
  };
  return {
    async withSerializableTx(fn) {
      return fn(tx);
    },
  };
}

const orangSiap = {
  id: "p1",
  namaLengkap: "Budi",
  unitKerjaId: "satker-1",
  status: "AKTIF",
  penugasanAktifIds: [],
};
const kursiSatker = {
  id: "f1",
  satkerId: "satker-1",
  jabatanNama: "Statistisi Ahli Pertama",
};

describe("penempatan massal", () => {
  it("menempatkan beberapa pegawai dalam satu transaksi", async () => {
    const dibuat: unknown[] = [];
    const useCase = new TempatkanPegawaiMassal(
      storePenempatan({
        pegawai: [orangSiap, { ...orangSiap, id: "p2", namaLengkap: "Citra" }],
        formasi: [kursiSatker],
        onCreate: (data) => dibuat.push(data),
      })
    );

    const hasil = await useCase.execute({
      satkerId: "satker-1",
      baris: [
        { pegawaiId: "p1", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
        { pegawaiId: "p2", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
      ],
    });

    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.dibuat, 2);
    assert.equal(dibuat.length, 2);
  });

  it("menolak pegawai yang sudah punya penugasan aktif — tanpa menulis apa pun", async () => {
    const dibuat: unknown[] = [];
    const useCase = new TempatkanPegawaiMassal(
      storePenempatan({
        pegawai: [
          orangSiap,
          {
            ...orangSiap,
            id: "p2",
            namaLengkap: "Citra",
            penugasanAktifIds: ["lama"],
          },
        ],
        formasi: [kursiSatker],
        onCreate: (data) => dibuat.push(data),
      })
    );

    const hasil = await useCase.execute({
      satkerId: "satker-1",
      baris: [
        { pegawaiId: "p1", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
        { pegawaiId: "p2", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
      ],
    });

    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /Citra/);
    // Baris pertama sah, tapi seluruh batch dibatalkan — separuh tersimpan
    // lebih buruk daripada tidak sama sekali.
    assert.deepEqual(dibuat, []);
  });

  it("menolak pegawai dari satker lain", async () => {
    const useCase = new TempatkanPegawaiMassal(
      storePenempatan({
        pegawai: [{ ...orangSiap, unitKerjaId: "satker-lain" }],
        formasi: [kursiSatker],
      })
    );
    const hasil = await useCase.execute({
      satkerId: "satker-1",
      baris: [
        { pegawaiId: "p1", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
      ],
    });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /bukan pegawai satker ini/i);
  });

  it("menolak formasi milik satker lain", async () => {
    const useCase = new TempatkanPegawaiMassal(
      storePenempatan({
        pegawai: [orangSiap],
        formasi: [{ ...kursiSatker, satkerId: "satker-lain" }],
      })
    );
    const hasil = await useCase.execute({
      satkerId: "satker-1",
      baris: [
        { pegawaiId: "p1", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
      ],
    });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /bukan milik satker ini/i);
  });

  it("menolak pegawai yang sama muncul dua kali dalam satu batch", async () => {
    const useCase = new TempatkanPegawaiMassal(storePenempatan({}));
    const hasil = await useCase.execute({
      satkerId: "satker-1",
      baris: [
        { pegawaiId: "p1", formasiJabatanId: "f1", statusPengisian: "DEFINITIF", tglMulai: null },
        { pegawaiId: "p1", formasiJabatanId: "f2", statusPengisian: "DEFINITIF", tglMulai: null },
      ],
    });
    assert.equal(hasil.ok, false);
    if (hasil.ok) return;
    assert.match(hasil.error.message, /lebih dari sekali/i);
  });

  // Regresi: cek "sudah punya penugasan aktif" pernah dibaca di luar
  // transaksi. Port hanya mengekspos pembacaan lewat `withSerializableTx`,
  // jadi use case secara struktural tidak bisa membaca di luar transaksi —
  // test ini mengunci bahwa pembacaan benar-benar lewat tx.
  it("membaca data validasi lewat tx port, bukan di luar transaksi", async () => {
    let dibacaDiDalamTx = false;
    const tx: IPenempatanMassalTx = {
      async findPegawaiUntukPenempatan() {
        dibacaDiDalamTx = true;
        return [orangSiap] as never;
      },
      async findFormasiUntukPenempatan() {
        return [kursiSatker] as never;
      },
      async createPenugasan() {},
    };
    const store: IPenugasanJabatanStore = {
      async withSerializableTx(fn) {
        return fn(tx);
      },
    };

    const hasil = await new TempatkanPegawaiMassal(store).execute({
      satkerId: "satker-1",
      baris: [
        {
          pegawaiId: "p1",
          formasiJabatanId: "f1",
          statusPengisian: "DEFINITIF",
          tglMulai: new Date("2026-01-01"),
        },
      ],
    });

    assert.equal(hasil.ok, true);
    assert.equal(dibacaDiDalamTx, true);
  });

  it("batch kosong tidak menulis apa pun", async () => {
    const useCase = new TempatkanPegawaiMassal(storePenempatan({}));
    const hasil = await useCase.execute({ satkerId: "satker-1", baris: [] });
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.dibuat, 0);
  });
});

describe("PrismaPenugasanJabatanStore", () => {
  it("menjalankan transaksi pada isolasi Serializable", async () => {
    let opsi: unknown = null;
    const txFake = {
      pegawai: { findMany: async () => [] },
      formasiJabatan: { findMany: async () => [] },
      penugasanJabatan: { create: async () => ({}) },
    };
    const prisma = asPrisma({
      $transaction: async (fn: (tx: unknown) => unknown, o: unknown) => {
        opsi = o;
        return fn(txFake);
      },
    });

    await new PrismaPenugasanJabatanStore(prisma).withSerializableTx(
      async (tx) => {
        await tx.findPegawaiUntukPenempatan(["p1"]);
        return 1;
      }
    );

    // RepeatableRead tidak cukup: Postgres hanya menolak write skew pada
    // Serializable.
    assert.deepEqual(opsi, { isolationLevel: "Serializable" });
  });
});

function queryPapan(over: {
  satker?: unknown;
  kursi?: unknown[];
  kandidat?: unknown[];
}): IPenugasanJabatanQuery {
  return {
    async findSatkerPapan() {
      return (over.satker ?? null) as never;
    },
    async findKursiPapan() {
      return (over.kursi ?? []) as never;
    },
    async findKandidatPapan() {
      return (over.kandidat ?? []) as never;
    },
    async findPegawaiAntrean() {
      return [] as never;
    },
    async findFormasiAntrean() {
      return [] as never;
    },
    async findPenugasanSemua() {
      return [] as never;
    },
  };
}

describe("papan penempatan", () => {
  it("menandai kursi yang jabatannya sama sebagai kandidat, bukan menebak nama", async () => {
    const useCase = new PapanPenempatan(
      queryPapan({
        satker: { id: "satker-1", name: "BPS Provinsi", kodeBps: "6500" },
        kursi: [
          {
            formasiJabatanId: "f1",
            jabatanId: "jab-statistisi",
            jabatanNama: "Statistisi Ahli Pertama",
            kebutuhanTahun: 2,
            pengisi: [],
          },
          {
            formasiJabatanId: "f2",
            jabatanId: "jab-pranata",
            jabatanNama: "Pranata Komputer Ahli Pertama",
            kebutuhanTahun: 1,
            pengisi: [],
          },
        ],
        kandidat: [
          {
            id: "p1",
            namaLengkap: "Budi",
            nip: "1",
            jabatan: "Statistisi Ahli Pertama BPS Provinsi",
            jabatanId: "jab-statistisi",
          },
          {
            id: "p2",
            namaLengkap: "Citra",
            nip: "2",
            jabatan: "Staf BPS Provinsi",
            jabatanId: null,
          },
        ],
      })
    );

    const hasil = await useCase.execute("satker-1", 2026);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;

    assert.deepEqual(hasil.value.belumDitempatkan[0].formasiCocok, ["f1"]);
    // Tanpa tautan katalog tidak ada kandidat — lebih baik kosong daripada
    // menyodorkan tebakan.
    assert.deepEqual(hasil.value.belumDitempatkan[1].formasiCocok, []);
    assert.equal(hasil.value.kursi[0].kebutuhan, 2);
  });

  it("melaporkan NotFound untuk satker yang tidak ada", async () => {
    const useCase = new PapanPenempatan(queryPapan({ satker: null }));
    const hasil = await useCase.execute("hilang", 2026);
    assert.equal(hasil.ok, false);
  });
});

describe("antrean belum ditempatkan", () => {
  function queryAntrean(
    pegawai: unknown[],
    formasi: unknown[],
    penugasan: unknown[] = []
  ): IPenugasanJabatanQuery {
    return {
      async findPegawaiAntrean() {
        return pegawai as never;
      },
      async findFormasiAntrean() {
        return formasi as never;
      },
      async findPenugasanSemua() {
        return penugasan as never;
      },
      async findSatkerPapan() {
        return null as never;
      },
      async findKursiPapan() {
        return [] as never;
      },
      async findKandidatPapan() {
        return [] as never;
      },
    };
  }

  it("memilah sebab dan menghitung kursi kosong sejenis", async () => {
    const useCase = new AntreanBelumDitempatkan(
      queryAntrean(
        [
          {
            id: "p1",
            namaLengkap: "Budi",
            nip: "1",
            jabatan: "Statistisi Ahli Pertama BPS Provinsi",
            jabatanId: "jab-1",
            statusKepegawaian: "PNS",
            unitKerjaId: "satker-1",
            unitKerjaName: "BPS Provinsi",
          },
          {
            id: "p2",
            namaLengkap: "Citra",
            nip: "2",
            jabatan: "Pranata Komputer Ahli Muda",
            jabatanId: "jab-2",
            statusKepegawaian: "PNS",
            unitKerjaId: "satker-1",
            unitKerjaName: "BPS Provinsi",
          },
          {
            id: "p3",
            namaLengkap: "Dedi",
            nip: "3",
            jabatan: "Staf BPS Provinsi",
            jabatanId: null,
            statusKepegawaian: "PNS",
            unitKerjaId: "satker-1",
            unitKerjaName: "BPS Provinsi",
          },
        ],
        [
          { id: "f1", satkerId: "satker-1", jabatanId: "jab-1" },
          { id: "f2", satkerId: "satker-1", jabatanId: "jab-2" },
        ],
        [
          {
            id: "a1",
            pegawaiId: "orang-lain",
            formasiJabatanId: "f2",
            tglMulai: null,
            tglSelesai: null,
          },
        ]
      )
    );

    const hasil = await useCase.execute();
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;

    assert.deepEqual(hasil.value.ringkasan, {
      ADA_KURSI_KOSONG: 1,
      TANPA_KURSI_KOSONG: 1,
      JABATAN_TIDAK_DIKENAL: 1,
    });
    assert.equal(hasil.value.baris[0].alasan, "ADA_KURSI_KOSONG");
    assert.equal(hasil.value.baris[0].kursiKosong, 1);
    assert.equal(hasil.value.baris[1].alasan, "TANPA_KURSI_KOSONG");
    assert.equal(hasil.value.baris[2].alasan, "JABATAN_TIDAK_DIKENAL");
  });

  it("mengecualikan pegawai tugas belajar — mereka punya keranjang sendiri", async () => {
    // Pernah terjadi: halaman antrean menulis aturannya sendiri, sehingga
    // pegawai PNS_TB muncul sebagai "belum ditempatkan" di sini padahal pohon
    // unit kerja menaruhnya di "Tugas belajar". Dua halaman berselisih soal
    // orang yang sama.
    const orang = (
      over: Record<string, unknown>
    ): Record<string, unknown> => ({
      id: "p1",
      namaLengkap: "Budi",
      nip: "1",
      jabatan: "Statistisi Ahli Pertama BPS Provinsi",
      jabatanId: "jab-1",
      statusKepegawaian: "PNS",
      unitKerjaId: "satker-1",
      unitKerjaName: "BPS Provinsi",
      ...over,
    });

    const useCase = new AntreanBelumDitempatkan(
      queryAntrean(
        [orang({ statusKepegawaian: "PNS_TB", jabatanId: null })],
        [{ id: "f1", satkerId: "satker-1", jabatanId: "jab-1" }]
      )
    );
    const hasil = await useCase.execute();
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.value.baris, []);
    assert.equal(hasil.value.ringkasan.JABATAN_TIDAK_DIKENAL, 0);
  });

  it("mengecualikan pegawai berstatus kepegawaian tidak lengkap", async () => {
    const useCase = new AntreanBelumDitempatkan(
      queryAntrean(
        [
          {
            id: "p1",
            namaLengkap: "Budi",
            nip: "1",
            jabatan: "Statistisi Ahli Pertama BPS Provinsi",
            jabatanId: null,
            statusKepegawaian: null,
            unitKerjaId: "satker-1",
            unitKerjaName: "BPS Provinsi",
          },
        ],
        [{ id: "f1", satkerId: "satker-1", jabatanId: "jab-1" }]
      )
    );
    const hasil = await useCase.execute();
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.value.baris, []);
  });

  it("mengecualikan pegawai yang sudah punya penugasan aktif", async () => {
    const useCase = new AntreanBelumDitempatkan(
      queryAntrean(
        [
          {
            id: "p1",
            namaLengkap: "Budi",
            nip: "1",
            jabatan: "Statistisi Ahli Pertama BPS Provinsi",
            jabatanId: "jab-1",
            statusKepegawaian: "PNS",
            unitKerjaId: "satker-1",
            unitKerjaName: "BPS Provinsi",
          },
        ],
        [{ id: "f1", satkerId: "satker-1", jabatanId: "jab-1" }],
        [
          {
            id: "a1",
            pegawaiId: "p1",
            formasiJabatanId: "f1",
            tglMulai: null,
            tglSelesai: null,
          },
        ]
      )
    );
    const hasil = await useCase.execute();
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.value.baris, []);
  });

  it("scope KEPALA kosong menghasilkan hasil kosong tanpa menyentuh query", async () => {
    let dipanggil = false;
    const tolak = () => {
      dipanggil = true;
      return [] as never;
    };
    const useCase = new AntreanBelumDitempatkan({
      findPegawaiAntrean: tolak,
      findFormasiAntrean: tolak,
      findPenugasanSemua: tolak,
      findSatkerPapan: tolak,
      findKursiPapan: tolak,
      findKandidatPapan: tolak,
    } as unknown as IPenugasanJabatanQuery);

    const hasil = await useCase.execute({ satkerIds: [] });
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.value.baris, []);
    assert.equal(dipanggil, false);
  });
});
