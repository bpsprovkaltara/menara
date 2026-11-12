import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { GetDetailPegawai } from "../src/core/use-cases/pegawai/GetDetailPegawai";
import type {
  IPegawaiDetailQuery,
  PegawaiDetailData,
} from "../src/core/repositories/IPegawaiDetailQuery";
import { Pegawai } from "../src/core/entities/Pegawai";
import type { DomainError } from "../src/core/errors/domain-error";
import { ok } from "../src/shared-kernel/result";

const fakePegawai = Pegawai.reconstitute({
  id: "p1",
  kinaraUserId: null,
  unitKerjaId: "u1",
  atasanId: null,
  nip: "198001012005011001",
  nipBps: null,
  namaLengkap: "Budi",
  email: "budi@example.test",
  nomorHp: null,
  username: null,
  jabatan: "Staf",
  jabatanPenugasan: null,
  jenisJabatan: "PEMULA" as never,
  jenjangJabatanId: null,
  golongan: "III/a",
  golonganId: null,
  eselon: null,
  role: "PEGAWAI" as never,
  status: "AKTIF" as never,
  statusKepegawaian: null,
  tempatLahir: null,
  tanggalLahir: null,
  jenisKelamin: null,
  agama: null,
  alamatAsal: null,
  pendidikanTerakhir: null,
  tglIjazah: null,
  tmtCpns: null,
  tmtGolongan: null,
  tmtJabatan: null,
  tanggalMasuk: new Date("2026-01-01"),
  foto: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  deletedAt: null,
});

const data: PegawaiDetailData = {
  pegawai: fakePegawai,
  unitKerjaNama: "BPS Provinsi",
  jenjangNama: null,
  atasan: null,
  userAkun: null,
  riwayatJabatan: [],
  totalRiwayatJabatan: 0,
  keanggotaanAktif: [],
};

function fakeQuery(hasil: PegawaiDetailData | null): IPegawaiDetailQuery {
  return {
    async findDetail() {
      return hasil;
    },
  };
}

describe("GetDetailPegawai", () => {
  it("pegawai tidak ada → NotFoundError (bukan throw)", async () => {
    const hasil = await new GetDetailPegawai(fakeQuery(null)).execute({
      id: "p1",
      riwayatSkip: 0,
      riwayatTake: 10,
    });
    assert.equal(hasil.ok, false);
    assert.equal((hasil as { error: DomainError }).error.name, "NotFoundError");
  });

  it("pegawai ada → ok dengan bundle utuh", async () => {
    const hasil = await new GetDetailPegawai(fakeQuery(data)).execute({
      id: "p1",
      riwayatSkip: 0,
      riwayatTake: 10,
    });
    assert.deepEqual(hasil, ok(data));
  });
});
