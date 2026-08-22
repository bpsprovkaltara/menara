import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { kelompokGolongan } from "../src/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AktivitasTerakhir } from "../src/core/use-cases/dashboard/AktivitasTerakhir";
import { bupTahun, hitungTanggalPensiun } from "../src/shared/utils/masa-kerja";
import { pisahkanRumpunJenjang } from "../src/shared/utils/jabatan";
import {
  buatKalimatAktivitas,
  labelSingkatSatker,
  hitungPemenuhan,
  hitungRataUsia,
  bandUsiaDominan,
  skalaDonutPegawai,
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

  it("JPT menang atas jenjang manapun (60 tahun)", () => {
    assert.equal(bupTahun("JPT", "Ahli Utama"), 60);
  });

  it("fungsional Ahli Utama → 65 tahun, Ahli Madya → 60 tahun per ADR", () => {
    assert.equal(bupTahun("FUNGSIONAL", "Ahli Utama"), 65);
    assert.equal(bupTahun("FUNGSIONAL", "Ahli Madya"), 60);
    assert.equal(bupTahun("FUNGSIONAL", "Ahli Muda"), 58);
    assert.equal(bupTahun("FUNGSIONAL", null), 58);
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

  it("meneruskan jenjang ke bupTahun untuk fungsional Ahli Madya/Utama", () => {
    const lahir = new Date("1968-03-15T00:00:00.000Z");
    const tglPensiunMadya = hitungTanggalPensiun(lahir, "FUNGSIONAL", "Ahli Madya");
    assert.equal(tglPensiunMadya.getUTCFullYear(), 1968 + 60);

    const tglPensiunUtama = hitungTanggalPensiun(lahir, "FUNGSIONAL", "Ahli Utama");
    assert.equal(tglPensiunUtama.getUTCFullYear(), 1968 + 65);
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

describe("hitungPemenuhan", () => {
  it("kasus normal: persen, kekurangan, dan lebar segmen dari rincian pemetaan", () => {
    // 78 terpetakan + 12 belum + 4 konflik = 94 tersedia (invarian).
    const slice = { kebutuhan: 120, tersedia: 94, terpetakan: 78, belumTerpetakan: 12, konflik: 4 };
    const hasil = hitungPemenuhan(slice);
    assert.ok(hasil);
    assert.equal(hasil.persen, 78);
    assert.equal(hasil.kekurangan, 26);
    assert.equal(hasil.kelebihan, 0);
    assert.deepEqual(
      hasil.segmen.map((s) => s.kode),
      ["terpetakan", "belumDipetakan", "konflik"],
    );
    const totalLebarSegmen = hasil.segmen.reduce((total, s) => total + s.lebar, 0);
    assert.ok(Math.abs(totalLebarSegmen - (100 - hasil.lebarSisa)) < 1e-9);
  });

  it("invarian: tersedia === terpetakan + belumTerpetakan + konflik", () => {
    const slice = { kebutuhan: 120, tersedia: 94, terpetakan: 78, belumTerpetakan: 12, konflik: 4 };
    assert.equal(slice.tersedia, slice.terpetakan + slice.belumTerpetakan + slice.konflik);
  });

  it("kebutuhan 0 → null (hindari bagi nol)", () => {
    assert.equal(
      hitungPemenuhan({ kebutuhan: 0, tersedia: 5, terpetakan: 5, belumTerpetakan: 0, konflik: 0 }),
      null,
    );
  });

  it("slice null (satker tanpa data ABK) → null", () => {
    assert.equal(hitungPemenuhan(null), null);
  });

  it("tersedia > kebutuhan → persen > 100, lebarSisa 0, kelebihan benar, kekurangan 0, total lebar 100", () => {
    // skala = max(100, 120) = 120, supaya total lebar segmen (120/120) tidak meluber.
    const slice = { kebutuhan: 100, tersedia: 120, terpetakan: 100, belumTerpetakan: 15, konflik: 5 };
    const hasil = hitungPemenuhan(slice);
    assert.ok(hasil);
    assert.equal(hasil.persen, 120);
    assert.equal(hasil.lebarSisa, 0);
    assert.equal(hasil.kelebihan, 20);
    assert.equal(hasil.kekurangan, 0);
    const totalLebarSegmen = hasil.segmen.reduce((total, s) => total + s.lebar, 0);
    assert.ok(Math.abs(totalLebarSegmen - 100) < 1e-9);
  });

  it("segmen ber-jumlah 0 dibuang dari array", () => {
    const slice = { kebutuhan: 50, tersedia: 40, terpetakan: 40, belumTerpetakan: 0, konflik: 0 };
    const hasil = hitungPemenuhan(slice);
    assert.ok(hasil);
    assert.deepEqual(
      hasil.segmen.map((s) => s.kode),
      ["terpetakan"],
    );
  });

  it("tersedia 0 → persen 0, segmen kosong, lebarSisa 100", () => {
    const slice = { kebutuhan: 50, tersedia: 0, terpetakan: 0, belumTerpetakan: 0, konflik: 0 };
    const hasil = hitungPemenuhan(slice);
    assert.deepEqual(hasil, { persen: 0, kekurangan: 50, kelebihan: 0, segmen: [], lebarSisa: 100 });
  });
});

describe("hitungRataUsia", () => {
  it("sebaran normal: rata-rata tertimbang dari midpoint tiap band", () => {
    // 10 org di ≤30 (mid 25), 5 org di 31-40 (mid 35.5)
    // total = 10*25 + 5*35.5 = 250 + 177.5 = 427.5, /15 = 28.5 → round 29
    const rata = hitungRataUsia([
      { kelompok: "≤ 30 tahun", lk: 6, pr: 4 },
      { kelompok: "31–40 tahun", lk: 3, pr: 2 },
    ]);
    assert.equal(rata, 29);
  });

  it("array kosong → null", () => {
    assert.equal(hitungRataUsia([]), null);
  });

  it("satu band saja → sama dengan midpoint band itu", () => {
    const rata = hitungRataUsia([{ kelompok: "41–50 tahun", lk: 2, pr: 1 }]);
    assert.equal(rata, 46); // round(45.5)
  });
});

describe("bandUsiaDominan", () => {
  const perUsiaGender = [
    { kelompok: "≤ 30 tahun", lk: 1, pr: 0 },
    { kelompok: "31–40 tahun", lk: 1, pr: 0 },
    { kelompok: "41–50 tahun", lk: 1, pr: 0 },
    { kelompok: "≥ 51 tahun", lk: 1, pr: 0 },
  ];

  it("rata-rata tepat di batas band (40 → band 1, 41 → band 2)", () => {
    assert.equal(bandUsiaDominan(perUsiaGender, 40), 1);
    assert.equal(bandUsiaDominan(perUsiaGender, 41), 2);
  });

  it("rata-rata null → null", () => {
    assert.equal(bandUsiaDominan(perUsiaGender, null), null);
  });

  it("perUsiaGender kosong → null meski rata-rata ada", () => {
    assert.equal(bandUsiaDominan([], 35), null);
  });
});

describe("skalaDonutPegawai", () => {
  it("total di batas bawah rentang → ukuran minimum", () => {
    const hasil = skalaDonutPegawai(10, { min: 10, max: 1000 });
    assert.deepEqual(hasil, { size: 148, strokeWidth: 16 });
  });

  it("total di batas atas rentang → ukuran maksimum (sama seperti default lama)", () => {
    const hasil = skalaDonutPegawai(1000, { min: 10, max: 1000 });
    assert.deepEqual(hasil, { size: 184, strokeWidth: 22 });
  });

  it("skala log, bukan linier: rata-rata aritmetika total sudah dekat ukuran maksimum", () => {
    // min=10, max=1000, mid aritmetika = 505 — kalau linier hasilnya persis
    // di tengah (166), tapi skala log1p mendorongnya jauh lebih dekat ke max
    // karena kompresi di ujung atas rentang.
    const hasil = skalaDonutPegawai(505, { min: 10, max: 1000 });
    assert.ok(hasil.size > 170, `size ${hasil.size} harus jelas di atas titik tengah linier (166)`);
    assert.ok(hasil.size < 184);
  });

  it("total di luar rentang di-clamp, tidak meluber dari batas", () => {
    const dibawah = skalaDonutPegawai(0, { min: 10, max: 1000 });
    assert.deepEqual(dibawah, { size: 148, strokeWidth: 16 });
    const diatas = skalaDonutPegawai(5000, { min: 10, max: 1000 });
    assert.deepEqual(diatas, { size: 184, strokeWidth: 22 });
  });

  it("rentang.max <= rentang.min (satu data point / semua satker sama besar) → ukuran maksimum, bukan NaN", () => {
    const sama = skalaDonutPegawai(50, { min: 50, max: 50 });
    assert.deepEqual(sama, { size: 184, strokeWidth: 22 });
    const terbalik = skalaDonutPegawai(50, { min: 80, max: 20 });
    assert.deepEqual(terbalik, { size: 184, strokeWidth: 22 });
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
