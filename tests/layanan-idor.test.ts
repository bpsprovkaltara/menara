import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { AuthorizationError, NotFoundError } from "@/core/errors/domain-error";
import { AmbilLampiran } from "@/core/use-cases/layanan/AmbilLampiran";
import { BalasTiket } from "@/core/use-cases/layanan/BalasTiket";
import { BukaPermintaanDariKonsultasi } from "@/core/use-cases/layanan/BukaPermintaanDariKonsultasi";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import { TandaiTiketDibaca } from "@/core/use-cases/layanan/TandaiTiketDibaca";
import { UbahStatusTiket } from "@/core/use-cases/layanan/UbahStatusTiket";
import type { KonteksGerbang } from "@/core/services/gerbang-layanan";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  PROV,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  jam,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";

/** Tim SDM provinsi beranggota `admin-sdm`; Kasubbag Umum kab adalah `ptg-kab`. */
const KONTEKS_PROV: KonteksGerbang = {
  jenisSatker: "PROVINSI",
  jabatanKepalaSubbagianTerdata: false,
  pemangkuSubbagian: [],
  anggotaTimSdm: [{ pegawaiId: "admin-sdm", berlaku: true }],
};

const ORANG = {
  pemilik: pembaca("pemilik", KAB),
  "ptg-kab": pembaca("ptg-kab", KAB),
  "kepala-kab": pembaca("kepala-kab", KAB, { kepalaSatker: true }),
  "kepala-prov": pembaca("kepala-prov", PROV, { kepalaSatker: true }),
  kabag: pembaca("kabag", PROV, { kepalaBagianUmum: true }),
  "admin-nonsdm": pembaca("admin-nonsdm", PROV, { adminProvinsi: true }),
  "admin-sdm": pembaca("admin-sdm", PROV, { adminProvinsi: true }),
  super: pembaca("super", PROV, { adminProvinsi: true, superAdmin: true }),
  lain: pembaca("lain", KAB),
} as const;
type Orang = keyof typeof ORANG;

const BERKAS = { id: "lamp-1", namaTampil: "sk.pdf", mimeType: "application/pdf", ukuran: 5, isi: new Uint8Array(5) };

function dunia(jalur: "SATKER" | "PROVINSI") {
  const fake = buatFakeTiketStore(
    [
      tiketFake({
        jalur,
        dikecualikanPegawaiIds: jalur === "PROVINSI" ? ["ptg-kab"] : [],
      }),
      tiketFake({ id: "tiket-2" }),
    ],
    {},
    undefined,
    { "tiket-1/lamp-1": BERKAS, "tiket-2/lamp-2": { ...BERKAS, id: "lamp-2" } },
  );
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery(ORANG),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV }),
    jam,
  };
  return {
    fake,
    get: new GetTiket(deps),
    balas: new BalasTiket(deps),
    status: new UbahStatusTiket(deps),
    dibaca: new TandaiTiketDibaca(deps),
    unduh: new AmbilLampiran(deps),
  };
}

type Hasil = "OK" | "403" | "404";
const KODE = { ok: "OK" } as const;

function kode(hasil: { ok: boolean; error?: unknown }): Hasil {
  if (hasil.ok) return KODE.ok;
  if (hasil.error instanceof NotFoundError) return "404";
  if (hasil.error instanceof AuthorizationError) return "403";
  throw new Error(`error tak terduga: ${String(hasil.error)}`);
}

/** Baris matriks spec §8.1 (R1). Urutan: get, balas, selesai, dibaca. */
const MATRIKS_SATKER: Record<Orang, [Hasil, Hasil, Hasil, Hasil]> = {
  pemilik: ["OK", "OK", "403", "OK"],
  "ptg-kab": ["OK", "OK", "OK", "OK"],
  "kepala-kab": ["404", "404", "404", "404"],
  "kepala-prov": ["404", "404", "404", "404"],
  kabag: ["404", "404", "404", "404"],
  "admin-nonsdm": ["OK", "403", "403", "OK"],
  "admin-sdm": ["OK", "403", "403", "OK"],
  super: ["404", "404", "404", "404"],
  lain: ["404", "404", "404", "404"],
};

/** Jalur PROVINSI, snapshot dikecualikan = [ptg-kab]. */
const MATRIKS_PROVINSI: Record<Orang, [Hasil, Hasil, Hasil, Hasil]> = {
  pemilik: ["OK", "OK", "403", "OK"],
  "ptg-kab": ["404", "404", "404", "404"],
  "kepala-kab": ["404", "404", "404", "404"],
  "kepala-prov": ["404", "404", "404", "404"],
  kabag: ["404", "404", "404", "404"],
  "admin-nonsdm": ["OK", "OK", "OK", "OK"],
  "admin-sdm": ["OK", "OK", "OK", "OK"],
  super: ["404", "404", "404", "404"],
  lain: ["404", "404", "404", "404"],
};

for (const [nama, jalur, matriks] of [
  ["jalur SATKER", "SATKER", MATRIKS_SATKER],
  ["jalur PROVINSI", "PROVINSI", MATRIKS_PROVINSI],
] as const) {
  describe(`IDOR tiket ${nama}`, () => {
    for (const orang of Object.keys(ORANG) as Orang[]) {
      it(`${orang}: get/balas/selesai/dibaca = ${matriks[orang].join(" ")}`, async () => {
        const [g, b, s, d] = matriks[orang];
        const userId = orang;
        const idTiket = "tiket-1";
        assert.equal(kode(await dunia(jalur).get.execute({ userId, tiketId: idTiket })), g, "get");
        assert.equal(
          kode(await dunia(jalur).balas.execute({ userId, tiketId: idTiket, isi: "halo" })),
          b,
          "balas",
        );
        assert.equal(
          kode(await dunia(jalur).status.execute({ userId, tiketId: idTiket, ke: "SELESAI" })),
          s,
          "selesai",
        );
        assert.equal(kode(await dunia(jalur).dibaca.execute({ userId, tiketId: idTiket })), d, "dibaca");
        // Pembaca berkas sama dengan pembaca tiket (spec lampiran §2).
        assert.equal(
          kode(await dunia(jalur).unduh.execute({ userId, tiketId: idTiket, lampiranId: "lamp-1" })),
          g,
          "unduh",
        );
      });
    }

    it("lampiran milik tiket lain: 404 dengan pesan yang sama seperti tiket terlarang", async () => {
      const w = dunia(jalur);
      const silang = await w.unduh.execute({ userId: "pemilik", tiketId: "tiket-1", lampiranId: "lamp-2" });
      const terlarang = await w.unduh.execute({ userId: "lain", tiketId: "tiket-1", lampiranId: "lamp-1" });
      assert.ok(!silang.ok && !terlarang.ok);
      assert.ok(silang.error instanceof NotFoundError);
      assert.equal(silang.error.message, terlarang.error.message);
    });

    it("pembaca yang berhak menerima metadata dan isi berkas", async () => {
      const hasil = await dunia(jalur).unduh.execute({ userId: "pemilik", tiketId: "tiket-1", lampiranId: "lamp-1" });
      assert.deepEqual(hasil, { ok: true, value: BERKAS });
    });

    it("tiket yang tidak ada sama dengan tiket yang tidak boleh dilihat (pesan seragam)", async () => {
      const w = dunia(jalur);
      const tidakAda = await w.get.execute({ userId: "lain", tiketId: "tidak-ada" });
      const terlarang = await w.get.execute({ userId: "lain", tiketId: "tiket-1" });
      assert.ok(!tidakAda.ok && !terlarang.ok);
      assert.equal(tidakAda.error.message, terlarang.error.message);
      assert.equal(tidakAda.error.code, terlarang.error.code);
    });
  });
}

/** Spec §8.1 baris R2. Tiket `minta` = PERUBAHAN_DATA TERBUKA; `teruskan` = sudah DITERUSKAN. */
function duniaR2(jalur: "SATKER" | "PROVINSI") {
  const dikecualikanPegawaiIds = jalur === "PROVINSI" ? ["ptg-kab"] : [];
  const permintaan = {
    jalur,
    dikecualikanPegawaiIds,
    laci: "PERMINTAAN" as const,
    jenisPermintaan: "PERUBAHAN_DATA" as const,
    kategoriPerubahanData: "PRESENSI" as const,
  };
  const fake = buatFakeTiketStore([
    tiketFake({ jalur, dikecualikanPegawaiIds }),
    tiketFake({ ...permintaan, id: "minta" }),
    tiketFake({ ...permintaan, id: "teruskan", status: "DITERUSKAN" }),
  ]);
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery(ORANG),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV }),
    jam,
  };
  return { get: new GetTiket(deps), status: new UbahStatusTiket(deps), buka: new BukaPermintaanDariKonsultasi(deps) };
}

/** Urutan: get permintaan, tolak, batalkan, buka permintaan dari konsultasi, get tiket DITERUSKAN. */
type BarisR2 = [Hasil, Hasil, Hasil, Hasil, Hasil];
const TERTUTUP_R2: BarisR2 = ["404", "404", "404", "404", "404"];

const MATRIKS_R2_SATKER: Record<Orang, BarisR2> = {
  pemilik: ["OK", "403", "OK", "403", "OK"],
  "ptg-kab": ["OK", "OK", "403", "OK", "OK"],
  "kepala-kab": TERTUTUP_R2,
  "kepala-prov": TERTUTUP_R2,
  kabag: TERTUTUP_R2,
  "admin-nonsdm": ["OK", "403", "403", "403", "OK"],
  "admin-sdm": ["OK", "403", "403", "403", "OK"],
  super: TERTUTUP_R2,
  lain: TERTUTUP_R2,
};

const MATRIKS_R2_PROVINSI: Record<Orang, BarisR2> = {
  pemilik: ["OK", "403", "OK", "403", "OK"],
  "ptg-kab": TERTUTUP_R2,
  "kepala-kab": TERTUTUP_R2,
  "kepala-prov": TERTUTUP_R2,
  kabag: TERTUTUP_R2,
  "admin-nonsdm": ["OK", "OK", "403", "OK", "OK"],
  "admin-sdm": ["OK", "OK", "403", "OK", "OK"],
  super: TERTUTUP_R2,
  lain: TERTUTUP_R2,
};

for (const [nama, jalur, matriks] of [
  ["jalur SATKER", "SATKER", MATRIKS_R2_SATKER],
  ["jalur PROVINSI", "PROVINSI", MATRIKS_R2_PROVINSI],
] as const) {
  describe(`IDOR permintaan R2 ${nama}`, () => {
    for (const orang of Object.keys(ORANG) as Orang[]) {
      it(`${orang}: get/tolak/batal/buka/get-diteruskan = ${matriks[orang].join(" ")}`, async () => {
        const [g, tolak, batal, buka, diteruskan] = matriks[orang];
        const userId = orang;
        assert.equal(kode(await duniaR2(jalur).get.execute({ userId, tiketId: "minta" })), g, "get");
        assert.equal(
          kode(await duniaR2(jalur).status.execute({ userId, tiketId: "minta", ke: "DITOLAK", catatan: "x" })),
          tolak,
          "tolak",
        );
        assert.equal(
          kode(await duniaR2(jalur).status.execute({ userId, tiketId: "minta", ke: "DIBATALKAN" })),
          batal,
          "batal",
        );
        assert.equal(
          kode(
            await duniaR2(jalur).buka.execute({
              userId,
              tiketId: "tiket-1",
              jenisPermintaan: "PERUBAHAN_DATA",
              kategoriPerubahanData: "PRESENSI",
              judul: "Perbaikan presensi",
              uraian: "Dinas luar.",
            }),
          ),
          buka,
          "buka",
        );
        // Diteruskan tidak membuka akses: Kepala tetap tidak membaca (spec §8.1).
        assert.equal(
          kode(await duniaR2(jalur).get.execute({ userId, tiketId: "teruskan" })),
          diteruskan,
          "get-diteruskan",
        );
      });
    }
  });
}
