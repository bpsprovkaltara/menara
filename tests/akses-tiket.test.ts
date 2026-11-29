import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  bolehMelihatTiket,
  bolehMenjawabTiket,
  type GerbangAntrean,
  type PembacaTiket,
  type TiketRingkas,
} from "@/core/services/gerbang-layanan";
import {
  evaluasiKriteria,
  kriteriaAksesTiket,
  petugasDiSatker,
} from "@/core/services/akses-tiket";

const PROV = "satker-prov";
const KAB = "satker-kab";

const gerbang = (ids: string[]): GerbangAntrean =>
  ids.length > 0
    ? {
        terbuka: true,
        petugas: ids.map((pegawaiId) => ({
          pegawaiId,
          kapasitas: "PETUGAS_LAYANAN" as const,
        })),
      }
    : { terbuka: false, alasan: "PETUGAS_KOSONG", petugas: [] };

/** Petugas satker X beralamat di X (dijamin PrismaGerbangLayananQuery). */
const GERBANG: Record<string, GerbangAntrean> = {
  [PROV]: gerbang(["ptg-prov"]),
  [KAB]: gerbang(["ptg-kab"]),
};
const SATKER_PEGAWAI: Record<string, string> = {
  "ptg-prov": PROV,
  "ptg-kab": KAB,
  pemilik: KAB,
  "admin-snapshot": PROV,
  luar: KAB,
};

function bangunPembaca(
  pegawaiId: string,
  bendera: Partial<Omit<PembacaTiket, "pegawaiId">>,
) {
  const satkerId = SATKER_PEGAWAI[pegawaiId] ?? null;
  const pembaca: PembacaTiket = {
    pegawaiId,
    adminProvinsi: false,
    superAdmin: false,
    kepalaSatker: false,
    kepalaBagianUmum: false,
    ...bendera,
  };
  return { pembaca, satkerId };
}

function* semuaPembaca() {
  const ya = [false, true];
  for (const adminProvinsi of ya)
    for (const superAdmin of ya)
      for (const kepalaSatker of ya)
        for (const kepalaBagianUmum of ya)
          for (const id of Object.keys(SATKER_PEGAWAI))
            yield bangunPembaca(id, {
              adminProvinsi,
              superAdmin,
              kepalaSatker,
              kepalaBagianUmum,
            });
}

function* semuaTiket() {
  for (const jalur of ["SATKER", "PROVINSI"] as const)
    for (const satkerId of [PROV, KAB])
      for (const dikecualikan of [[], ["ptg-prov"], ["ptg-kab", "admin-snapshot"]])
        yield {
          satkerId,
          ringkas: {
            pemilikPegawaiId: "pemilik",
            jalur,
            dikecualikanPegawaiIds: dikecualikan,
          } satisfies TiketRingkas,
        };
}

describe("petugasDiSatker", () => {
  it("mengembalikan satker hanya bila pegawai termasuk petugas gerbang", () => {
    assert.equal(
      petugasDiSatker({ pegawaiId: "ptg-kab", satkerId: KAB }, GERBANG[KAB]),
      KAB,
    );
    assert.equal(
      petugasDiSatker({ pegawaiId: "luar", satkerId: KAB }, GERBANG[KAB]),
      null,
    );
    assert.equal(
      petugasDiSatker({ pegawaiId: null, satkerId: KAB }, GERBANG[KAB]),
      null,
    );
  });

  it("gerbang tertutup selalu null", () => {
    assert.equal(
      petugasDiSatker({ pegawaiId: "ptg-kab", satkerId: KAB }, gerbang([])),
      null,
    );
  });
});

describe("kriteriaAksesTiket dan evaluasiKriteria", () => {
  it("setara dengan bolehMelihatTiket/bolehMenjawabTiket untuk semua kombinasi", () => {
    let diperiksa = 0;
    for (const { pembaca, satkerId } of semuaPembaca()) {
      const petugasDi = petugasDiSatker(
        { pegawaiId: pembaca.pegawaiId, satkerId },
        satkerId ? GERBANG[satkerId] : gerbang([]),
      );
      const kriteria = kriteriaAksesTiket({ ...pembaca, petugasDiSatkerId: petugasDi });
      assert.ok(kriteria);
      for (const { satkerId: satkerTiket, ringkas } of semuaTiket()) {
        const gerbangTiket = GERBANG[satkerTiket];
        assert.deepEqual(
          evaluasiKriteria(kriteria, { ...ringkas, satkerId: satkerTiket }),
          {
            terlihat: bolehMelihatTiket(ringkas, pembaca, gerbangTiket),
            dapatDijawab: bolehMenjawabTiket(ringkas, pembaca, gerbangTiket),
          },
          JSON.stringify({ pembaca, satkerTiket, ringkas }),
        );
        diperiksa += 1;
      }
    }
    assert.equal(diperiksa, 16 * 5 * 12); // 16 kombinasi bendera × 5 pegawai × 12 tiket
  });

  it("pegawaiId null menghasilkan null", () => {
    assert.equal(
      kriteriaAksesTiket({
        pegawaiId: null,
        adminProvinsi: true,
        superAdmin: false,
        kepalaSatker: false,
        kepalaBagianUmum: false,
        petugasDiSatkerId: null,
      }),
      null,
    );
  });

  it("Kasubbag Umum kab menjawab tiket SATKER satkernya", () => {
    const { pembaca } = bangunPembaca("ptg-kab", {});
    const k = kriteriaAksesTiket({ ...pembaca, petugasDiSatkerId: KAB })!;
    const hasil = evaluasiKriteria(k, {
      pemilikPegawaiId: "pemilik",
      jalur: "SATKER",
      satkerId: KAB,
      dikecualikanPegawaiIds: [],
    });
    assert.deepEqual(hasil, { terlihat: true, dapatDijawab: true });
  });

  it("Kasubbag Umum yang juga ADMIN provinsi tidak melihat tiket PROVINSI satkernya", () => {
    const { pembaca } = bangunPembaca("ptg-kab", { adminProvinsi: true });
    const k = kriteriaAksesTiket({ ...pembaca, petugasDiSatkerId: KAB })!;
    const hasil = evaluasiKriteria(k, {
      pemilikPegawaiId: "pemilik",
      jalur: "PROVINSI",
      satkerId: KAB,
      dikecualikanPegawaiIds: [],
    });
    assert.deepEqual(hasil, { terlihat: false, dapatDijawab: false });
  });

  it("Kepala dan SUPER_ADMIN tertutup, kecuali tiket milik sendiri", () => {
    for (const bendera of [
      { kepalaSatker: true },
      { kepalaBagianUmum: true },
      { superAdmin: true },
    ]) {
      const { pembaca } = bangunPembaca("luar", { adminProvinsi: true, ...bendera });
      const k = kriteriaAksesTiket({ ...pembaca, petugasDiSatkerId: null })!;
      assert.equal(k.tertutup, true);
      const tiketOrangLain = {
        pemilikPegawaiId: "pemilik",
        jalur: "PROVINSI" as const,
        satkerId: KAB,
        dikecualikanPegawaiIds: [],
      };
      assert.deepEqual(evaluasiKriteria(k, tiketOrangLain), {
        terlihat: false,
        dapatDijawab: false,
      });
      assert.deepEqual(
        evaluasiKriteria(k, { ...tiketOrangLain, pemilikPegawaiId: "luar" }),
        { terlihat: true, dapatDijawab: false },
      );
    }
  });

  it("ADMIN provinsi tanpa satker petugas melihat tiket PROVINSI dari semua satker", () => {
    const { pembaca } = bangunPembaca("admin-snapshot", { adminProvinsi: true });
    const k = kriteriaAksesTiket({ ...pembaca, petugasDiSatkerId: null })!;
    for (const satkerId of [PROV, KAB]) {
      const hasil = evaluasiKriteria(k, {
        pemilikPegawaiId: "pemilik",
        jalur: "PROVINSI",
        satkerId,
        dikecualikanPegawaiIds: ["ptg-kab"],
      });
      assert.deepEqual(hasil, { terlihat: true, dapatDijawab: true });
    }
  });
});
