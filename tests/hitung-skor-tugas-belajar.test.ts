/**
 * Use case HitungSkorTugasBelajar — skor kelayakan tugas belajar dari profil
 * pengembangan, parameter poin sebagai data (bukan angka keras), lalu upsert
 * totalnya per periode. Query dan repository memakai objek biasa (fake).
 */
import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { HitungSkorTugasBelajar } from "../src/core/use-cases/tugas-belajar/HitungSkorTugasBelajar";
import type { ITugasBelajarQuery } from "../src/core/repositories/ITugasBelajarQuery";
import type { IPenilaianTugasBelajarRepository } from "../src/core/repositories/IPenilaianTugasBelajarRepository";
import type { SetPenilaianTugasBelajarDTO } from "../src/core/repositories/IPenilaianTugasBelajarRepository";
import { PenilaianTugasBelajar } from "../src/core/entities/PenilaianTugasBelajar";

const PARAMS = [
  { kriteria: "Pengalaman Ketua Tim", label: "Sudah", nilaiMin: null, nilaiMax: null, poin: 25 },
  { kriteria: "Pengelola Anggaran", label: "Sudah", nilaiMin: null, nilaiMax: null, poin: 15 },
  { kriteria: "CA/CC", label: "CA", nilaiMin: null, nilaiMax: null, poin: 10 },
  { kriteria: "IST Propinsi/Kabupaten", label: "Provinsi", nilaiMin: null, nilaiMax: null, poin: 5 },
];

interface RepoFake {
  upsert: (dto: SetPenilaianTugasBelajarDTO) => Promise<PenilaianTugasBelajar>;
  tersimpan: SetPenilaianTugasBelajarDTO[];
}

function repoFake(): RepoFake {
  const tersimpan: SetPenilaianTugasBelajarDTO[] = [];
  return {
    tersimpan,
    upsert: async (dto) => {
      tersimpan.push(dto);
      return PenilaianTugasBelajar.reconstitute({
        id: "ptb-1",
        pegawaiId: dto.pegawaiId,
        periode: dto.periode,
        totalPoin: dto.totalPoin,
        jenjangTujuan: dto.jenjangTujuan,
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
      });
    },
  };
}

function queryFake(opsi: {
  pegawai?: unknown;
  params?: unknown;
} = {}) {
  return {
    findPegawaiAktifDenganProfil: async () => opsi.pegawai ?? null,
    findParameterPoinTbib: async () => opsi.params ?? PARAMS,
  } as unknown as ITugasBelajarQuery;
}

const repo = (fake: RepoFake) =>
  fake as unknown as IPenilaianTugasBelajarRepository;

describe("HitungSkorTugasBelajar", () => {
  it("err NOT_FOUND — pegawai tidak ada, upsert tidak dipanggil", async () => {
    const fake = repoFake();
    const hasil = await new HitungSkorTugasBelajar(
      queryFake({ pegawai: null }),
      repo(fake),
    ).execute({ pegawaiId: "peg-hilang", periode: "2026-S1" });
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.code, "NOT_FOUND");
    assert.equal(fake.tersimpan.length, 0);
  });

  it("ok — profil lengkap: 4 komponen dihitung dari parameter poin", async () => {
    const fake = repoFake();
    const hasil = await new HitungSkorTugasBelajar(
      queryFake({
        pegawai: {
          profilPengembangan: {
            pengalamanKetuaTim: true,
            pengelolaAnggaran: true,
            agenPerubahan: "CA",
            statusIst: "Provinsi",
          },
        },
      }),
      repo(fake),
    ).execute({ pegawaiId: "peg-1", periode: "2026-S1" });
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.total, 55);
    assert.deepEqual(
      hasil.value.komponen.map((k) => [k.kriteria, k.poin]),
      [
        ["Pengalaman Ketua Tim", 25],
        ["Pengelola Anggaran", 15],
        ["CA/CC", 10],
        ["IST Propinsi/Kabupaten", 5],
      ],
    );
    assert.equal(hasil.value.penilaian.totalPoin, 55);
    assert.deepEqual(fake.tersimpan[0], {
      pegawaiId: "peg-1",
      periode: "2026-S1",
      totalPoin: 55,
      jenjangTujuan: null,
    });
  });

  it("ok — profil kosong: seluruh komponen 0, tetap upsert total 0", async () => {
    const fake = repoFake();
    const hasil = await new HitungSkorTugasBelajar(
      queryFake({ pegawai: { profilPengembangan: null } }),
      repo(fake),
    ).execute({ pegawaiId: "peg-1", periode: "2026-S1" });
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.equal(hasil.value.total, 0);
    assert.ok(hasil.value.komponen.every((k) => k.poin === 0));
    assert.equal(fake.tersimpan[0]?.totalPoin, 0);
  });

  it("ok — jenjangTujuan diteruskan ke upsert", async () => {
    const fake = repoFake();
    await new HitungSkorTugasBelajar(
      queryFake({
        pegawai: {
          profilPengembangan: { pengalamanKetuaTim: null, pengelolaAnggaran: null },
        },
      }),
      repo(fake),
    ).execute({ pegawaiId: "peg-1", periode: "2026-S1", jenjangTujuan: "Ahli" });
    assert.equal(fake.tersimpan[0]?.jenjangTujuan, "Ahli");
  });
});