import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { kelompokGolongan } from "../src/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AktivitasTerakhir } from "../src/core/use-cases/dashboard/AktivitasTerakhir";
import { bupTahun, hitungTanggalPensiun } from "../src/shared/utils/masa-kerja";
import { pisahkanRumpunJenjang } from "../src/shared/utils/jabatan";
import {
  buatKalimatAktivitas,
  labelSingkatSatker,
} from "../src/app/(dashboard)/dashboard/dashboard-presenters";

describe("kelompokGolongan (dashboard komposisi)", () => {
  it("mengambil angka romawi sebelum '/'", () => {
    assert.equal(kelompokGolongan("III/a"), "III");
    assert.equal(kelompokGolongan("IV/e"), "IV");
    assert.equal(kelompokGolongan("I/b"), "I");
  });
});

describe("bupTahun (Agenda Kepegawaian)", () => {
  it("JPT → 60 tahun, selain itu → 58 tahun", () => {
    assert.equal(bupTahun("JPT"), 60);
    assert.equal(bupTahun("PELAKSANA"), 58);
    assert.equal(bupTahun("FUNGSIONAL"), 58);
  });
});

describe("hitungTanggalPensiun (Agenda Kepegawaian)", () => {
  it("menambahkan BUP tahun ke tanggal lahir", () => {
    const lahir = new Date("1968-03-15T00:00:00.000Z");
    const tglPensiunNonJpt = hitungTanggalPensiun(lahir, "PELAKSANA");
    assert.equal(tglPensiunNonJpt.getUTCFullYear(), 1968 + 58);

    const tglPensiunJpt = hitungTanggalPensiun(lahir, "JPT");
    assert.equal(tglPensiunJpt.getUTCFullYear(), 1968 + 60);
  });
});

describe("pisahkanRumpunJenjang (Rincian Jabatan Fungsional)", () => {
  it("memisahkan rumpun dua kata dari jenjang 'Ahli Muda'", () => {
    assert.deepEqual(pisahkanRumpunJenjang("Pranata Komputer Ahli Muda BPS Provinsi"), {
      rumpun: "Pranata Komputer",
      jenjang: "Ahli Muda",
    });
  });

  it("memisahkan rumpun satu kata dari jenjang 'Terampil'", () => {
    assert.deepEqual(pisahkanRumpunJenjang("Statistisi Terampil BPS Provinsi"), {
      rumpun: "Statistisi",
      jenjang: "Terampil",
    });
  });

  it("jenjang relasional menang atas hasil parse teks", () => {
    assert.deepEqual(
      pisahkanRumpunJenjang("Pranata Komputer Ahli Muda BPS Provinsi", "Ahli Madya"),
      { rumpun: "Pranata Komputer", jenjang: "Ahli Madya" }
    );
  });

  it("null bila jabatan tidak mengandung keyword jenjang (non-fungsional)", () => {
    assert.equal(pisahkanRumpunJenjang("Kepala Bidang Statistik Produksi"), null);
  });

  it("null bila prefix rumpun kosong (keyword di awal string)", () => {
    assert.equal(pisahkanRumpunJenjang("Ahli Muda"), null);
  });
});

describe("labelSingkatSatker", () => {
  it("menormalisasi nama unit BPS menjadi label wilayah yang ringkas", () => {
    assert.equal(
      labelSingkatSatker("BPS Provinsi Kalimantan Utara"),
      "Provinsi"
    );
    assert.equal(labelSingkatSatker("BPS Kabupaten Malinau"), "Malinau");
    assert.equal(labelSingkatSatker("BPS Kota Tarakan"), "Tarakan");
  });

  it("mempertahankan nama unit yang tidak mengikuti pola BPS", () => {
    assert.equal(labelSingkatSatker("Sekretariat Menara"), "Sekretariat Menara");
  });
});

describe("buatKalimatAktivitas", () => {
  it("menghasilkan kalimat aktif dengan label entitas yang ramah pengguna", () => {
    assert.equal(
      buatKalimatAktivitas({
        aksi: "Diubah",
        entitas: "AK Bulanan",
        nama: "Rina",
        waktu: new Date("2026-01-01T00:00:00.000Z"),
      }),
      "Rina mengubah AK Bulanan"
    );
  });
});

describe("AktivitasTerakhir", () => {
  it("membatasi query ke entitas dashboard dan memetakan nama pegawai", async () => {
    let auditArgs: unknown;
    const prisma = {
      auditLog: {
        findMany: async (args: unknown) => {
          auditArgs = args;
          return [
            {
              action: "UPDATE",
              entity: "ak_bulanan",
              entityId: "ak-1",
              occurredAt: new Date("2026-01-02T00:00:00.000Z"),
            },
            {
              action: "CREATE",
              entity: "usulan_kp",
              entityId: "kp-1",
              occurredAt: new Date("2026-01-01T00:00:00.000Z"),
            },
          ];
        },
      },
      akBulanan: {
        findMany: async () => [
          { id: "ak-1", pegawai: { namaLengkap: "Rina" } },
        ],
      },
      usulanKenaikanPangkat: {
        findMany: async () => [
          { id: "kp-1", pegawai: { namaLengkap: "Budi" } },
        ],
      },
    };

    const result = await new AktivitasTerakhir(
      prisma as never
    ).execute();

    assert.deepEqual(auditArgs, {
      where: { entity: { in: ["ak_bulanan", "usulan_kp"] } },
      orderBy: { occurredAt: "desc" },
      take: 8,
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(
      result.value.map(({ aksi, entitas, nama }) => ({
        aksi,
        entitas,
        nama,
      })),
      [
        { aksi: "Diubah", entitas: "AK Bulanan", nama: "Rina" },
        { aksi: "Ditambahkan", entitas: "Usulan KP", nama: "Budi" },
      ]
    );
    assert.equal(
      result.value.some(
        (item) =>
          item.nama === "—" ||
          item.entitas.includes("_") ||
          /^[A-Z_]+$/.test(item.aksi)
      ),
      false
    );
  });
});
