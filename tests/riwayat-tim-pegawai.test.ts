/** Hak lihat riwayat tim dan catatan: ditolak di server sebelum query dijalankan. */
import { describe, expect, it } from "bun:test";
import { BacaRiwayatTimPegawai } from "../src/core/use-cases/tim-sync/BacaRiwayatTimPegawai";
import type { IRiwayatTimQuery } from "../src/core/repositories/IRiwayatTimQuery";
import { AuthorizationError } from "../src/core/errors/domain-error";
import { isErr } from "../src/shared-kernel/result";

const SINKRON = new Date("2026-11-01T00:00:00Z");
const fake = () => {
  const panggilan: string[] = [];
  const query: IRiwayatTimQuery = {
    daftar: async (id) => {
      panggilan.push(id);
      return [
        {
          id: "k1", timNama: "Tim A", satker: "BPS X", periode: "2026", periodeMulai: null, periodeSelesai: null, isKetua: false,
          tanggalMulai: new Date("2026-01-01"), tanggalSelesai: null, status: "AKTIF", sumber: "KIPAPP",
          catatan: "rahasia",
        },
      ];
    },
    sinkronTerakhir: async () => SINKRON,
  };
  return { query, panggilan };
};
const jalankan = (penampil: object, target: { pegawaiId: string; unitKerjaId: string | null }) => {
  const { query, panggilan } = fake();
  return new BacaRiwayatTimPegawai(query)
    .execute({ penampil: penampil as never, ...target })
    .then((hasil) => ({ hasil, panggilan }));
};

describe("BacaRiwayatTimPegawai", () => {
  it("pegawai melihat riwayat dan catatan sendiri, bukan milik orang lain", async () => {
    const saya = { role: "PEGAWAI", pegawaiId: "p1", scope: null };
    const { hasil } = await jalankan(saya, { pegawaiId: "p1", unitKerjaId: "u1" });
    expect(!isErr(hasil) && hasil.value.baris[0].catatan).toBe("rahasia");
    const lain = await jalankan(saya, { pegawaiId: "p2", unitKerjaId: "u1" });
    expect(isErr(lain.hasil) && lain.hasil.error).toBeInstanceOf(AuthorizationError);
    expect(lain.panggilan).toEqual([]);
  });

  it("ADMIN dan SUPER_ADMIN melihat catatan siapa pun", async () => {
    for (const role of ["ADMIN", "SUPER_ADMIN"]) {
      const { hasil } = await jalankan({ role, pegawaiId: null, scope: null }, { pegawaiId: "p9", unitKerjaId: null });
      expect(!isErr(hasil) && hasil.value.baris[0].catatan).toBe("rahasia");
      expect(!isErr(hasil) && hasil.value.sinkronTerakhir).toEqual(SINKRON);
    }
  });

  it("KEPALA hanya untuk pegawai dalam subtree unitnya", async () => {
    const kepala = { role: "KEPALA", pegawaiId: "k", scope: ["u1", "u2"] };
    const dalam = await jalankan(kepala, { pegawaiId: "p1", unitKerjaId: "u2" });
    expect(!isErr(dalam.hasil) && dalam.hasil.value.baris[0].catatan).toBe("rahasia");
    for (const unitKerjaId of ["u9", null]) {
      const luar = await jalankan(kepala, { pegawaiId: "p1", unitKerjaId });
      expect(isErr(luar.hasil) && luar.hasil.error).toBeInstanceOf(AuthorizationError);
      expect(luar.panggilan).toEqual([]);
    }
  });

  it("KEPALA dengan scope kosong tidak melihat apa pun", async () => {
    const { hasil, panggilan } = await jalankan({ role: "KEPALA", pegawaiId: "k", scope: [] }, { pegawaiId: "p1", unitKerjaId: "u1" });
    expect(isErr(hasil)).toBe(true);
    expect(panggilan).toEqual([]);
  });
});
