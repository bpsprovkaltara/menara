import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { kelompokGolongan, RingkasanStatistikSDM } from "../src/core/use-cases/dashboard/RingkasanStatistikSDM";
import { AktivitasTerakhir } from "../src/core/use-cases/dashboard/AktivitasTerakhir";
import type { IDashboardQuery } from "../src/core/repositories/IDashboardQuery";
import { bupTahun, hitungTanggalPensiun } from "../src/shared/utils/masa-kerja";
import { pisahkanRumpunJenjang } from "../src/shared/utils/jabatan";
import { hitungPemenuhan } from "../src/shared/utils/pemenuhan";
import { labelSingkatSatker } from "../src/shared/utils/satker";
import { DashboardClient } from "../src/app/(dashboard)/dashboard/dashboard-client";
import { PerluTindakan } from "../src/app/(dashboard)/dashboard/perlu-tindakan";
import {
  buatKalimatAktivitas,
  sapaanWaktu,
  susunAgenda,
  susunGolongan,
  susunKebutuhan,
  susunKursi,
  susunPiramida,
  susunRumpun,
  susunTindakan,
  waktuRelatif,
  type KebutuhanSatker,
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
  it("menyebut pemilik data sebagai objek, bukan sebagai pelaku", () => {
    assert.equal(
      buatKalimatAktivitas({
        aksi: "Diubah",
        entitas: "AK Bulanan",
        nama: "Rina",
        waktu: new Date("2026-01-01T00:00:00.000Z"),
      }),
      "AK Bulanan Rina diubah"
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

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("susunRumpun", () => {
  it("menggabungkan 'Penugasan …', mengurutkan jenjang dari terendah, dan menambah baris sisa", () => {
    const baris = susunRumpun(
      [
        { rumpun: "Statistisi", jenjang: "Penyelia", jumlah: 1 },
        { rumpun: "Statistisi", jenjang: "Ahli Madya", jumlah: 2 },
        { rumpun: "Statistisi", jenjang: "Terampil", jumlah: 1 },
        { rumpun: "Statistisi", jenjang: "Ahli Pertama", jumlah: 3 },
        { rumpun: "Pranata Humas", jenjang: "Ahli Muda", jumlah: 4 },
        { rumpun: "Penugasan Pranata Humas", jenjang: "Ahli Muda", jumlah: 1 },
      ],
      14,
    );
    assert.deepEqual(baris.map((b) => [b.rumpun, b.jumlah]), [
      ["Statistisi", 7],
      ["Pranata Humas", 5],
      ["Rumpun belum terbaca", 2],
    ]);
    assert.deepEqual(baris[0].jenjang.map((j) => j.nama), [
      "Ahli Pertama",
      "Ahli Madya",
      "Terampil",
      "Penyelia",
    ]);
  });

  it("tanpa pejabat fungsional → kosong", () => {
    assert.deepEqual(susunRumpun([], 0), []);
  });
});

describe("susunGolongan", () => {
  it("menghitung per golongan dan pegawai di luar I–IV", () => {
    const hasil = susunGolongan(
      [
        { utama: "II", sub: "c", jumlah: 2 },
        { utama: "III", sub: "-", jumlah: 1 },
        { utama: "III", sub: "a", jumlah: 5 },
      ],
      11,
    );
    assert.deepEqual(hasil.kelompok.map((k) => [k.utama, k.jumlah]), [["II", 2], ["III", 6]]);
    assert.equal(hasil.maks, 5);
    assert.equal(hasil.diLuar, 3);
  });
});

describe("susunPiramida", () => {
  it("satker kecil memakai skala minimum; yang tak lengkap dihitung terpisah", () => {
    const p = susunPiramida(
      [{ kelompok: "≤ 25", lk: 2, pr: 1 }, { kelompok: "≥ 56", lk: 0, pr: 1 }],
      6,
    );
    assert.equal(p.skala, 15);
    assert.equal(p.perFigur, 1);
    assert.deepEqual(p.terbanyak, { kelompok: "≤ 25", persen: 75 });
    assert.equal(p.jelangPensiun, 1);
    assert.equal(p.tidakTergambar, 2);
  });

  it("jumlah besar: satu figur mewakili beberapa pegawai", () => {
    assert.equal(susunPiramida([{ kelompok: "31–35", lk: 81, pr: 3 }], 84).perFigur, 3);
  });

  it("tanpa data → tidak ada kelompok terbanyak", () => {
    assert.equal(susunPiramida([{ kelompok: "≤ 25", lk: 0, pr: 0 }], 0).terbanyak, null);
  });
});

const satker = (over: Partial<KebutuhanSatker>): KebutuhanSatker => ({
  satkerId: "s",
  nama: "Malinau",
  provinsi: false,
  kebutuhan: 10,
  tersedia: 10,
  terpetakan: 10,
  belumTerpetakan: 0,
  konflik: 0,
  ...over,
});

describe("susunKursi", () => {
  const hitung = (s: KebutuhanSatker) =>
    susunKursi(s).reduce<Record<string, number>>((a, k) => ({ ...a, [k]: (a[k] ?? 0) + 1 }), {});

  it("kekurangan mengisi sampai jumlah kebutuhan", () => {
    assert.deepEqual(
      hitung(satker({ kebutuhan: 10, tersedia: 7, terpetakan: 4, belumTerpetakan: 2, konflik: 1 })),
      { terpetakan: 4, konflik: 1, belumDipetakan: 2, kurang: 3 },
    );
  });

  it("kelebihan lebih besar dari yang terpetakan tidak error dan menyisakan konflik", () => {
    assert.deepEqual(
      hitung(satker({ kebutuhan: 2, tersedia: 7, terpetakan: 1, belumTerpetakan: 5, konflik: 1 })),
      { belumDipetakan: 1, konflik: 1, kelebihan: 5 },
    );
  });
});

describe("susunKebutuhan", () => {
  const prov = satker({ satkerId: "p", nama: "Provinsi", provinsi: true, kebutuhan: 78, tersedia: 69 });
  const kurang = satker({ satkerId: "a", nama: "Tana Tidung", kebutuhan: 31, tersedia: 20 });
  const lebih = satker({ satkerId: "b", nama: "Tarakan", kebutuhan: 30, tersedia: 32 });

  it("memisahkan provinsi; kelebihan satu satker tidak menutup kekurangan satker lain", () => {
    const hasil = susunKebutuhan([lebih, prov, kurang], null);
    assert.deepEqual(hasil.provinsi.map((b) => b.nama), ["Provinsi"]);
    assert.deepEqual(hasil.kabkota.map((b) => b.nama), ["Tana Tidung", "Tarakan"]);
    assert.equal(hasil.kolom, 39);
    assert.equal(hasil.kalimat, "Masih kurang 20 pegawai: 9 di provinsi, 11 di kabupaten/kota.");
  });

  it("kalimat mengikuti satker terpilih, termasuk yang tanpa data ABK", () => {
    assert.match(susunKebutuhan([prov, lebih], "b").kalimat, /32 pegawai dari kebutuhan 30, kelebihan 2/);
    assert.match(susunKebutuhan([prov], "x").kalimat, /belum punya data ABK/);
  });

  it("satu tingkat saja dan semua terpenuhi", () => {
    assert.equal(susunKebutuhan([kurang], null).kalimat, "Masih kurang 11 pegawai.");
    assert.match(susunKebutuhan([lebih], null).kalimat, /sudah terpenuhi/);
  });
});

const agendaKosong = {
  kenaikanPangkat: { count: 0 },
  pensiun: { count: 0, daftar: [] as Array<{ nama: string; satker: string; tanggal: Date }> },
  periodeKp: [] as Array<{ nama: string; tanggalEfektif: Date; jumlahUsulan: number }>,
  usulanMenunggu: 0,
};
const href = { usulan: "/u", kpLayak: "/k", pensiun: "/p", belumDipetakan: "/b", konflik: "/c" };

describe("susunTindakan", () => {
  it("menyembunyikan yang nol", () => {
    assert.deepEqual(
      susunTindakan({ agenda: agendaKosong, antreanLayanan: 0, kebutuhan: [satker({})], href }),
      [],
    );
  });

  it("mengisi jumlah, tujuan, dan keterangan dari data nyata", () => {
    const items = susunTindakan({
      agenda: {
        ...agendaKosong,
        usulanMenunggu: 7,
        periodeKp: [
          { nama: "Januari", tanggalEfektif: utc("2027-01-01"), jumlahUsulan: 0 },
          { nama: "April", tanggalEfektif: utc("2027-04-01"), jumlahUsulan: 7 },
        ],
      },
      antreanLayanan: 5,
      kebutuhan: [
        satker({ nama: "Provinsi", belumTerpetakan: 4, konflik: 1 }),
        satker({ nama: "Bulungan", belumTerpetakan: 2 }),
      ],
      href,
    });
    assert.deepEqual(items.map((i) => [i.jumlah, i.keterangan, i.href]), [
      [7, "Usulan terdekat: periode 1 April 2027", "/u"],
      [5, "Di antrean Anda", "/layanan/antrean"],
      [6, "Terbanyak di Provinsi (4)", "/b"],
      [1, "Semuanya di Provinsi", "/c"],
    ]);
  });
});

describe("scope kosong (KEPALA tanpa unit)", () => {
  it("ketiga kartu tampil sebagai keadaan kosong, tidak melempar", async () => {
    const stats = await new RingkasanStatistikSDM({
      listSatker: async () => [],
      listPegawaiAgregat: async () => [],
    } as unknown as IDashboardQuery).execute({ unitKerjaIds: [] });
    if (!stats.ok) throw stats.error;
    const html = renderToStaticMarkup(
      createElement(DashboardClient, {
        sapaan: "Selamat pagi",
        namaUser: "Kepala",
        tanggal: "Jumat, 25 Desember 2026",
        cakupan: { nama: "Semua unit Anda", singkat: "Semua unit Anda" },
        ...stats.value,
        kebutuhan: [],
        tahunAbk: null,
        hrefKebutuhan: "/kepala/abk",
        tindakan: createElement(PerluTindakan, { items: [], cakupan: "Semua unit Anda" }),
      }),
    );
    for (const teks of [
      "Belum ada pejabat fungsional",
      "Belum ada data golongan",
      "Belum ada data usia",
      "Belum ada data ABK",
      "Tidak ada yang menunggu",
    ]) {
      assert.ok(html.includes(teks), teks);
    }
    assert.ok(!html.includes("Cakupan data"));
    assert.ok(!html.includes("NaN"));
  });
});

describe("susunAgenda", () => {
  const kini = new Date("2026-12-25T02:00:00.000Z");
  const pensiun = (tanggal: string) => ({ nama: "Budi", satker: "BPS Kabupaten Malinau", tanggal: utc(tanggal) });
  const denganPensiun = (...tanggal: string[]) => ({
    ...agendaKosong,
    pensiun: { count: tanggal.length, daftar: tanggal.map(pensiun) },
  });

  it("bulan berjalan yang kosong dilewati; tahun ditulis di awal dan di Januari", () => {
    const bulan = susunAgenda(denganPensiun("2027-02-14"), kini);
    assert.deepEqual(bulan.map((b) => b.label), ["Jan 2027", "Feb", "Mar", "Apr", "Mei", "Jun"]);
    assert.deepEqual(bulan[1].acara.map((a) => [a.tanggal, a.rincian]), [["14 Feb", "Budi, Malinau"]]);
  });

  it("tidak ada pensiun yang hilang di kedua ujung jendela", () => {
    const bulan = susunAgenda(denganPensiun("2026-12-30", "2027-06-25"), kini);
    assert.equal(bulan.length, 7);
    assert.equal(bulan[0].label, "Des 2026");
    assert.equal(bulan.flatMap((b) => b.acara).length, 2);
  });

  it("31 Agustus + 6 bulan meluber ke Maret dan tetap tampil", () => {
    const bulan = susunAgenda(denganPensiun("2027-03-02"), new Date("2026-08-31T02:00:00.000Z"));
    assert.equal(bulan.at(-1)?.acara.length, 1);
  });
});

describe("waktu dashboard (WITA)", () => {
  it("sapaan memakai jam WITA, bukan jam server", () => {
    assert.equal(sapaanWaktu(new Date("2026-12-25T00:00:00Z")), "Selamat pagi"); // 08.00
    assert.equal(sapaanWaktu(new Date("2026-12-25T05:00:00Z")), "Selamat siang"); // 13.00
    assert.equal(sapaanWaktu(new Date("2026-12-25T09:00:00Z")), "Selamat sore"); // 17.00
    assert.equal(sapaanWaktu(new Date("2026-12-25T16:30:00Z")), "Selamat pagi"); // 00.30
  });

  it("waktu relatif: menit, jam, kemarin, lalu tanggal", () => {
    const kini = new Date("2026-12-25T02:00:00Z"); // 10.00 WITA
    assert.equal(waktuRelatif(new Date("2026-12-25T01:59:40Z"), kini), "Baru saja");
    assert.equal(waktuRelatif(new Date("2026-12-25T01:40:00Z"), kini), "20 menit lalu");
    assert.equal(waktuRelatif(new Date("2026-12-24T17:00:00Z"), kini), "9 jam lalu");
    assert.equal(waktuRelatif(new Date("2026-12-24T07:42:00Z"), kini), "Kemarin, 15.42");
    assert.equal(waktuRelatif(new Date("2026-12-12T07:42:00Z"), kini), "12 Des, 15.42");
  });
});

describe("AktivitasTerakhir", () => {
  it("membatasi ke 8 entri terbaru dan memetakan nama pegawai", async () => {
    let auditTake: number | undefined;
    const query = {
      listAktivitasAudit: async (take: number) => {
        auditTake = take;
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
      listNamaPegawaiAkBulanan: async () => [{ id: "ak-1", namaPegawai: "Rina" }],
      listNamaPegawaiUsulan: async () => [{ id: "kp-1", namaPegawai: "Budi" }],
    } as unknown as IDashboardQuery;

    const result = await new AktivitasTerakhir(query).execute();

    assert.equal(auditTake, 8);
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
