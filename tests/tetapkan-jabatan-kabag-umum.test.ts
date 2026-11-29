import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { TetapkanJabatanKabagUmum } from "../src/core/use-cases/unit-kerja/TetapkanJabatanKabagUmum";
import type {
  IJabatanKabagUmumStore,
  JabatanKabagUmumAuditInput,
} from "../src/core/repositories/IJabatanKabagUmumStore";
import { NotFoundError, ValidationError } from "../src/core/errors/domain-error";

function store(opsi: {
  jenisSatker?: "PROVINSI" | "KABUPATEN" | null;
  saatIni?: string | null;
  jabatan?: { id: string; aktif: boolean } | null;
  unitAda?: boolean;
}) {
  const ditulis: Array<{ unit: string; jabatanId: string | null; audit: JabatanKabagUmumAuditInput }> = [];
  const s: IJabatanKabagUmumStore = {
    async findUnitKerjaAktif(id) {
      if (opsi.unitAda === false) return null;
      return { id, jenisSatker: opsi.jenisSatker === undefined ? "PROVINSI" : opsi.jenisSatker, jabatanKabagUmumId: opsi.saatIni ?? null };
    },
    async findJabatan() {
      return opsi.jabatan === undefined ? { id: "jab-1", aktif: true } : opsi.jabatan;
    },
    async tetapkanDenganAudit(unit, jabatanId, audit) {
      ditulis.push({ unit, jabatanId, audit });
    },
  };
  return { s, ditulis };
}

describe("TetapkanJabatanKabagUmum", () => {
  it("memilih jabatan pada satker provinsi dan mencatat audit before/after", async () => {
    const { s, ditulis } = store({ saatIni: "jab-lama" });
    const hasil = await new TetapkanJabatanKabagUmum(s).execute({ unitKerjaId: "u1", jabatanId: "jab-1", actorId: "a1" });
    assert.equal(hasil.ok, true);
    assert.equal(ditulis.length, 1);
    assert.equal(ditulis[0]!.jabatanId, "jab-1");
    assert.deepEqual(ditulis[0]!.audit.before, { jabatanKabagUmumId: "jab-lama" });
    assert.deepEqual(ditulis[0]!.audit.after, { jabatanKabagUmumId: "jab-1" });
    assert.equal(ditulis[0]!.audit.actorId, "a1");
  });

  it("mengosongkan pilihan tanpa memeriksa jabatan", async () => {
    const { s, ditulis } = store({ saatIni: "jab-lama", jabatan: null });
    const hasil = await new TetapkanJabatanKabagUmum(s).execute({ unitKerjaId: "u1", jabatanId: null });
    assert.equal(hasil.ok, true);
    assert.equal(ditulis[0]!.jabatanId, null);
  });

  it("menolak satker kabupaten/kota dan satker tanpa jenis", async () => {
    for (const jenisSatker of ["KABUPATEN", null] as const) {
      const { s, ditulis } = store({ jenisSatker });
      const hasil = await new TetapkanJabatanKabagUmum(s).execute({ unitKerjaId: "u1", jabatanId: "jab-1" });
      assert.equal(hasil.ok, false);
      if (!hasil.ok) assert.ok(hasil.error instanceof ValidationError);
      assert.equal(ditulis.length, 0);
    }
  });

  it("menolak pengosongan pada satker kabupaten pun (tidak ada yang bisa ditulis)", async () => {
    const { s, ditulis } = store({ jenisSatker: "KABUPATEN" });
    const hasil = await new TetapkanJabatanKabagUmum(s).execute({ unitKerjaId: "u1", jabatanId: null });
    assert.equal(hasil.ok, false);
    assert.equal(ditulis.length, 0);
  });

  it("unit tidak ada: NotFound; jabatan tidak ada atau nonaktif: Validation", async () => {
    const a = await new TetapkanJabatanKabagUmum(store({ unitAda: false }).s).execute({ unitKerjaId: "u1", jabatanId: "jab-1" });
    assert.ok(!a.ok && a.error instanceof NotFoundError);
    for (const jabatan of [null, { id: "jab-1", aktif: false }]) {
      const w = store({ jabatan });
      const b = await new TetapkanJabatanKabagUmum(w.s).execute({ unitKerjaId: "u1", jabatanId: "jab-1" });
      assert.ok(!b.ok && b.error instanceof ValidationError);
      assert.equal(w.ditulis.length, 0);
    }
  });
});
