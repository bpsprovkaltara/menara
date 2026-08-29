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
  ringkasAtensiPemenuhan,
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
    assert.equal(hasil.konflik, 4);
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
    assert.deepEqual(hasil, {
      persen: 0,
      kekurangan: 50,
      kelebihan: 0,
      konflik: 0,
      segmen: [],
      lebarSisa: 100,
    });
  });
});

describe("ringkasAtensiPemenuhan", () => {
  const hasil = (slice: {
    kebutuhan: number;
    tersedia: number;
    terpetakan: number;
    belumTerpetakan: number;
    konflik: number;
  }) => hitungPemenuhan(slice);

  it("tanpa data ABK → null, hero menyembunyikan baris atensi", () => {
    assert.equal(ringkasAtensiPemenuhan(null), null);
    assert.equal(ringkasAtensiPemenuhan(hitungPemenuhan(null)), null);
  });

  it("kekurangan saja → nada kekurangan, teks menyebut jumlah formasi", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 120, tersedia: 94, terpetakan: 94, belumTerpetakan: 0, konflik: 0 }),
    );
    assert.ok(atensi);
    assert.equal(atensi.nada, "kekurangan");
    assert.equal(atensi.teks, "26 formasi belum terisi");
  });

  it("kekurangan memimpin, konflik jadi klausa kedua", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 120, tersedia: 94, terpetakan: 78, belumTerpetakan: 12, konflik: 4 }),
    );
    assert.ok(atensi);
    assert.equal(atensi.nada, "kekurangan");
    assert.equal(atensi.teks, "26 formasi belum terisi · 4 pemetaan konflik");
  });

  it("konflik saja (kebutuhan terpenuhi) → nada konflik", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 50, tersedia: 50, terpetakan: 44, belumTerpetakan: 0, konflik: 6 }),
    );
    assert.ok(atensi);
    assert.equal(atensi.nada, "konflik");
    assert.equal(atensi.teks, "6 pemetaan konflik");
  });

  it("kekurangan 0 dan konflik 0 → nada aman", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 50, tersedia: 50, terpetakan: 50, belumTerpetakan: 0, konflik: 0 }),
    );
    assert.deepEqual(atensi, { nada: "aman", teks: "Formasi terpenuhi, pemetaan bersih" });
  });

  it("kelebihan pegawai bukan peringatan — tetap aman selama tidak ada konflik", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 100, tersedia: 120, terpetakan: 120, belumTerpetakan: 0, konflik: 0 }),
    );
    assert.ok(atensi);
    assert.equal(atensi.nada, "aman");
  });

  it("kelebihan pegawai dengan konflik → nada konflik, kekurangan tidak disebut", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 100, tersedia: 120, terpetakan: 100, belumTerpetakan: 15, konflik: 5 }),
    );
    assert.ok(atensi);
    assert.equal(atensi.nada, "konflik");
    assert.equal(atensi.teks, "5 pemetaan konflik");
  });

  it("satu formasi → satuan tetap sama (tanpa pluralisasi Inggris)", () => {
    const atensi = ringkasAtensiPemenuhan(
      hasil({ kebutuhan: 51, tersedia: 50, terpetakan: 50, belumTerpetakan: 0, konflik: 0 }),
    );
    assert.ok(atensi);
    assert.equal(atensi.teks, "1 formasi belum terisi");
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
