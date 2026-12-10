import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { UnitKerja } from "../src/core/entities/UnitKerja";
import type {
  CreateUnitKerjaDTO,
  IUnitKerjaRepository,
} from "../src/core/repositories/IUnitKerjaRepository";
import { ValidationError } from "../src/core/errors/domain-error";
import { CreateUnitKerja } from "../src/core/use-cases/unit-kerja/CreateUnitKerja";
import {
  createUnitKerjaSchema,
  updateUnitKerjaSchema,
} from "../src/shared/validations/unit-kerja.validation";
import {
  JABATAN_KEPALA_KOSONG,
  susunPayloadJabatanKepala,
} from "../src/app/(dashboard)/(kepegawaian)/unit-kerja/[id]/payload-jabatan-kepala";

const NOW = new Date("2026-09-25T00:00:00.000Z");
// Boundary memvalidasi UUID, jadi data uji harus berbentuk UUID sungguhan.
const JABATAN_KASUBBAG = "6f1d3c9a-2b4e-4a7f-9c81-0d5e7a3b1f24";

function unit(overrides: Partial<Parameters<typeof UnitKerja.reconstitute>[0]> = {}) {
  return UnitKerja.reconstitute({
    id: "unit-provinsi",
    code: "6500",
    name: "BPS Provinsi Kalimantan Utara",
    level: 1,
    parentId: null,
    kepalaId: null,
    sortOrder: 1,
    kodeBps: "6500",
    kodeOrg: "92000",
    jenisSatker: "PROVINSI",
    wilayah: "Prov. Kalimantan Utara",
    jabatanKepalaId: "jabatan-kepala-provinsi",
    kotaPenetapan: null,
    createdById: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  });
}

function fakeRepo(input: {
  parent?: UnitKerja | null;
  jabatan?: { id: string; aktif: boolean; pimpinanUnit: boolean } | null;
}) {
  let created: CreateUnitKerjaDTO | null = null;
  const repo = {
    async findById(id: string) {
      return id === input.parent?.id ? input.parent : null;
    },
    async findByCode() {
      return null;
    },
    async create(dto: CreateUnitKerjaDTO) {
      created = dto;
      return unit(dto);
    },
    async findJabatanUntukKepalaUnit() {
      return input.jabatan ?? null;
    },
    async findAll() {
      return { data: [], total: 0 };
    },
    async update() {
      return unit();
    },
    async delete() {},
    async findActiveDependents() {
      return { hasChildUnit: false, hasPegawai: false };
    },
  } satisfies IUnitKerjaRepository;
  return { repo, get created() { return created; } };
}

const validProvince = {
  code: "6500",
  name: "BPS Provinsi Kalimantan Utara",
  level: 1,
  parentId: null,
  kodeBps: "6500",
  kodeOrg: "92000",
  jenisSatker: "PROVINSI" as const,
  wilayah: "Prov. Kalimantan Utara",
  jabatanKepalaId: "00000000-0000-4000-8000-000000000001",
};

describe("invariant UnitKerja = satker", () => {
  it("boundary create mewajibkan seluruh metadata satker dan menolak kepalaId", () => {
    assert.equal(createUnitKerjaSchema.safeParse({ code: "x", name: "X", level: 1 }).success, false);
    assert.equal(
      createUnitKerjaSchema.safeParse({ ...validProvince, kepalaId: null }).success,
      false,
    );
    assert.equal(createUnitKerjaSchema.safeParse(validProvince).success, true);
  });

  it("boundary update tidak dapat mengosongkan wilayah atau jabatan kepala", () => {
    assert.equal(updateUnitKerjaSchema.safeParse({ wilayah: null }).success, false);
    assert.equal(updateUnitKerjaSchema.safeParse({ jabatanKepalaId: null }).success, false);
  });

  // Panel edit pernah mengirim `null` untuk kedua isian saat dikosongkan,
  // sehingga boundary di atas menolaknya sebagai 400 — aksi yang ditawarkan
  // layar tetapi tidak pernah bisa berhasil. Payload panel kini disusun satu
  // fungsi murni yang menolak pengosongan lebih dulu, di sisi klien.
  it("panel menolak wilayah kosong sebelum request berangkat", () => {
    const hasil = susunPayloadJabatanKepala("   ", "jabatan-kepala-provinsi", "");
    assert.equal(hasil.ok, false);
    assert.match(hasil.ok === false ? hasil.pesan : "", /[Ww]ilayah/);
    assert.equal(hasil.ok === false ? hasil.field : null, "wilayah");
  });

  it("panel menolak jabatan kepala yang belum dipilih", () => {
    const hasil = susunPayloadJabatanKepala("Prov. Kalimantan Utara", JABATAN_KEPALA_KOSONG, "");
    assert.equal(hasil.ok, false);
    assert.match(hasil.ok === false ? hasil.pesan : "", /[Jj]abatan kepala/);
    assert.equal(hasil.ok === false ? hasil.field : null, "jabatanKepala");
  });

  it("payload panel yang sah selalu diterima boundary PATCH", () => {
    const hasil = susunPayloadJabatanKepala("  Kab. Nunukan  ", JABATAN_KASUBBAG, "  Nunukan  ");
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(hasil.payload, {
      wilayah: "Kab. Nunukan",
      jabatanKepalaId: JABATAN_KASUBBAG,
      kotaPenetapan: "Nunukan",
    });
    assert.equal(updateUnitKerjaSchema.safeParse(hasil.payload).success, true);
  });

  it("kota penetapan: dikosongkan menjadi null, tidak dikirim berarti tidak diubah", () => {
    const parse = (body: object) => updateUnitKerjaSchema.parse(body);
    assert.equal(parse({ kotaPenetapan: "  " }).kotaPenetapan, null);
    assert.equal(parse({ kotaPenetapan: null }).kotaPenetapan, null);
    assert.equal("kotaPenetapan" in parse({ name: "BPS Uji" }), false);
    assert.equal(updateUnitKerjaSchema.safeParse({ kotaPenetapan: "x".repeat(101) }).success, false);
  });

  it("create menyimpan metadata satker lengkap", async () => {
    const deps = fakeRepo({
      jabatan: {
        id: validProvince.jabatanKepalaId,
        aktif: true,
        pimpinanUnit: true,
      },
    });
    const result = await new CreateUnitKerja(deps.repo).execute(validProvince);

    assert.equal(result.ok, true);
    assert.equal(deps.created?.kodeBps, "6500");
    assert.equal(deps.created?.jenisSatker, "PROVINSI");
    assert.equal(deps.created?.jabatanKepalaId, validProvince.jabatanKepalaId);
  });

  it("kabupaten/kota wajib berada tepat di bawah satker provinsi", async () => {
    const jabatan = {
      id: validProvince.jabatanKepalaId,
      aktif: true,
      pimpinanUnit: true,
    };
    const tanpaInduk = fakeRepo({ jabatan });
    const resultTanpaInduk = await new CreateUnitKerja(tanpaInduk.repo).execute({
      ...validProvince,
      code: "6501",
      kodeBps: "6501",
      jenisSatker: "KABUPATEN",
      level: 2,
    });
    assert.ok(!resultTanpaInduk.ok && resultTanpaInduk.error instanceof ValidationError);

    const indukBukanProvinsi = fakeRepo({
      jabatan,
      parent: unit({ id: "unit-induk", jenisSatker: "KABUPATEN", level: 2 }),
    });
    const resultInduk = await new CreateUnitKerja(indukBukanProvinsi.repo).execute({
      ...validProvince,
      code: "6502",
      kodeBps: "6502",
      jenisSatker: "KABUPATEN",
      level: 2,
      parentId: "unit-induk",
    });
    assert.ok(!resultInduk.ok && resultInduk.error instanceof ValidationError);
  });

  it("create menolak jabatan kepala yang bukan pimpinan aktif", async () => {
    const deps = fakeRepo({
      jabatan: {
        id: validProvince.jabatanKepalaId,
        aktif: false,
        pimpinanUnit: true,
      },
    });
    const result = await new CreateUnitKerja(deps.repo).execute(validProvince);
    assert.ok(!result.ok && result.error instanceof ValidationError);
    assert.equal(deps.created, null);
  });
});
