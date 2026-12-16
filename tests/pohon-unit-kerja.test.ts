import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  PohonUnitKerja,
  type PohonNode,
} from "../src/core/use-cases/unit-kerja/PohonUnitKerja";
import type {
  PetaFormasi,
  PetaPegawai,
  PetaSatker,
  PetaJabatanResult,
} from "../src/core/use-cases/abk/PetaJabatan";
import { JenisJabatan } from "../src/generated/prisma/enums";
import { unwrap } from "../src/interface-adapters/http/unwrap";

const satkerA = { id: "satker-6500", nama: "BPS Provinsi Kalimantan Utara", kode: "6500" };
const satkerB = { id: "satker-6571", nama: "BPS Kota Tarakan", kode: "6571" };
const satkerC = { id: "satker-6572", nama: "BPS Kabupaten Bulungan", kode: "6572" };

type PetaPegawaiStatus = PetaPegawai["status"];

function pegawai(
  id: string,
  namaLengkap: string,
  jabatan: string,
  satker: { id: string; nama: string; kode: string | null },
  status: PetaPegawaiStatus = "TERPETAKAN"
): PetaPegawai {
  return {
    id,
    namaLengkap,
    nip: `NIP-${id}`,
    jabatan,
    status,
    satkerId: satker.id,
    satkerNama: satker.nama,
    satkerKode: satker.kode,
    statusPengisian: null,
  };
}

function formasi(
  id: string,
  namaJabatan: string,
  jenisJabatan: JenisJabatan,
  jenjangJabatan: string | null,
  kebutuhan: number,
  isi: PetaPegawai[]
): PetaFormasi {
  return {
    id,
    jabatanId: `jabatan-${id}`,
    namaJabatan,
    jenisJabatan,
    jenjangJabatanId: null,
    jenjangJabatan,
    kebutuhan,
    adaKebutuhanTahunIni: true,
    existingAktual: isi.length,
    gapAktual: isi.length - kebutuhan,
    pegawai: isi,
  };
}

type KepalaOverride = Partial<
  Pick<
    PetaSatker,
    | "formasiKepalaId"
    | "kepalaId"
    | "namaKepala"
    | "jabatanKepalaId"
    | "namaJabatanKepala"
    | "alasanDriftKepala"
  >
>;

function satkerNode(
  satker: { id: string; nama: string; kode: string | null },
  formasi: PetaFormasi[],
  buckets: Partial<Pick<PetaSatker, "belumTerpetakan" | "konflik" | "tugasBelajar" | "statusTidakLengkap">> = {},
  kepala: KepalaOverride = {}
): PetaSatker {
  return {
    id: satker.id,
    nama: satker.nama,
    kode: satker.kode,
    formasiKepalaId: kepala.formasiKepalaId ?? null,
    kepalaId: kepala.kepalaId ?? null,
    namaKepala: kepala.namaKepala ?? null,
    jabatanKepalaId: kepala.jabatanKepalaId ?? null,
    namaJabatanKepala: kepala.namaJabatanKepala ?? null,
    alasanDriftKepala: kepala.alasanDriftKepala ?? [],
    formasi,
    belumTerpetakan: buckets.belumTerpetakan ?? [],
    konflik: buckets.konflik ?? [],
    tugasBelajar: buckets.tugasBelajar ?? [],
    statusTidakLengkap: buckets.statusTidakLengkap ?? [],
  };
}

const formasiA: PetaFormasi[] = [
  formasi("f-jpt", "Kepala BPS Provinsi", JenisJabatan.JPT, null, 1, [
    pegawai("pegawai-andi", "Andi Saputra", "Kepala BPS Provinsi", satkerA),
  ]),
  formasi("f-adm", "Kepala Bidang Statistik", JenisJabatan.ADMINISTRATOR, null, 1, [
    pegawai("pegawai-budi", "Budi Hartono", "Kepala Bidang Statistik", satkerA),
  ]),
  formasi("f-png", "Pengawas Muda", JenisJabatan.PENGAWAS, null, 1, [
    pegawai("pegawai-citra", "Citra Dewi", "Pengawas Muda", satkerA),
  ]),
  formasi("f-fun-madya", "Statistisi Ahli Madya", JenisJabatan.FUNGSIONAL, "Ahli Madya", 2, [
    pegawai("pegawai-dewi", "Dewi Sartika", "Statistisi Ahli Madya", satkerA),
  ]),
  formasi("f-fun-muda", "Statistisi Ahli Muda", JenisJabatan.FUNGSIONAL, "Ahli Muda", 3, [
    pegawai("pegawai-erwin", "Erwin Putra", "Statistisi Ahli Muda", satkerA),
    pegawai("pegawai-fajar", "Fajar Ramadhan", "Statistisi Ahli Muda", satkerA),
  ]),
  formasi("f-fun-tanpa-a", "Penata Leksika", JenisJabatan.FUNGSIONAL, null, 1, [
    pegawai("pegawai-gita", "Gita Melati", "Penata Leksika", satkerA),
  ]),
  formasi("f-fun-tanpa-b", "Arsiparis", JenisJabatan.FUNGSIONAL, "   ", 1, [
    pegawai("pegawai-habibah", "Habibah Nur", "Arsiparis", satkerA),
  ]),
  formasi("f-pel", "Pengadministrasi Perkantoran", JenisJabatan.PELAKSANA, null, 2, [
    pegawai("pegawai-irpan", "Irpan Maulana", "Pengadministrasi Perkantoran", satkerA),
  ]),
  formasi("f-pel-kosong", "Pengelola Sarana", JenisJabatan.PELAKSANA, null, 1, []),
];

function petaJabatanPalsu(daftarFormasi: PetaFormasi[] = formasiA): PetaJabatanResult {
  return {
    tahun: 2025,
    tahunTersedia: [2024, 2025, 2026],
    satkerOptions: [satkerA, satkerB, satkerC].map((satker) => ({
      ...satker,
      totalKebutuhan: 0,
      totalAktual: 0,
    })),
    jenjangOptions: [],
    jabatanOptions: [],
    satkerAktif: satkerA.id,
    lintasSatker: true,
    satker: [
      satkerNode(
        satkerA,
        daftarFormasi,
        {
          belumTerpetakan: [
            pegawai("pegawai-joko", "Joko Susilo", "Staf Umum", satkerA, "BELUM_TERPETAKAN"),
            pegawai("pegawai-gita", "Gita Melati", "Penata Leksika", satkerA, "BELUM_TERPETAKAN"),
          ],
          konflik: [
            pegawai("pegawai-kurnia", "Kurnia Aji", "Statistisi", satkerA, "KONFLIK"),
          ],
          tugasBelajar: [
            pegawai("pegawai-laila", "Laila Rahma", "Statistisi", satkerA, "TUGAS_BELAJAR"),
          ],
          statusTidakLengkap: [
            pegawai("pegawai-mamat", "Mamat Suryana", "Pengadministrasi", satkerA, "STATUS_TIDAK_LENGKAP"),
          ],
        },
        { kepalaId: "pegawai-andi", namaKepala: "Andi Saputra" }
      ),
      satkerNode(satkerB, [
        formasi("f-pel-b", "Pengadministrasi Perkantoran", JenisJabatan.PELAKSANA, null, 1, []),
      ]),
      satkerNode(satkerC, [
        formasi("f-fun-c", "Statistisi Ahli Pertama", JenisJabatan.FUNGSIONAL, "Ahli Pertama", 1, [
          pegawai("pegawai-mira", "Mira Handayani", "Statistisi Ahli Pertama", satkerC),
        ]),
      ]),
    ],
    ringkasan: {
      pegawaiAktif: 0,
      terpetakan: 0,
      belumTerpetakan: 0,
      konflik: 0,
      tugasBelajar: 0,
      statusTidakLengkap: 0,
    },
  };
}

const unitKerjaPalsu = [
  {
    id: satkerA.id,
    code: "6500",
    name: satkerA.nama,
    level: 1,
  },
  {
    id: satkerB.id,
    code: "6571",
    name: satkerB.nama,
    level: 1,
  },
  {
    id: "unit-x",
    code: "UX",
    name: "Unit Simulasi Tanpa Data",
    level: 2,
  },
];

async function jalankan(formasi: PetaFormasi[] = formasiA) {
  const useCase = new PohonUnitKerja(
    async () => petaJabatanPalsu(formasi),
    async () => unitKerjaPalsu
  );
  return unwrap(await useCase.execute({ tahun: 2025 }));
}

async function jalankanDenganKepala(kepala: KepalaOverride) {
  const useCase = new PohonUnitKerja(
    async () => ({
      ...petaJabatanPalsu(),
      satker: [satkerNode(satkerA, formasiA, {}, kepala)],
    }),
    async () => unitKerjaPalsu
  );
  return unwrap(await useCase.execute({ tahun: 2025 }));
}

function cariSatker(hasil: Awaited<ReturnType<typeof jalankan>>, satkerId: string): PohonNode {
  const node = hasil.pohon.find((row) => row.id === `satker:${satkerId}`);
  assert.ok(node, `node satker ${satkerId} harus ada`);
  return node;
}

function kumpulId(node: PohonNode, acc: string[] = []): string[] {
  acc.push(node.id);
  for (const anak of node.anak) kumpulId(anak, acc);
  return acc;
}

function hitungDaun(node: PohonNode): number {
  if (node.kind === "PEGAWAI") return 1;
  return node.anak.reduce((sum, anak) => sum + hitungDaun(anak), 0);
}

function assertKonservasi(node: PohonNode): number {
  const total = node.anak.reduce((sum, anak) => sum + assertKonservasi(anak), 0);
  const expected = node.kind === "PEGAWAI" ? 1 : total;
  assert.equal(
    node.jumlahPegawai,
    expected,
    `jumlahPegawai ${node.id} harus ${expected}, dapat ${node.jumlahPegawai}`
  );
  return expected;
}

describe("pohon unit kerja", () => {
  it("menjumlahkan kursi formasi kosong per satker, termasuk formasi tanpa pegawai", async () => {
    const hasil = await jalankan();
    // madya 2-1, muda 3-2, pelaksana 2-1, pengelola sarana 1-0
    assert.equal(cariSatker(hasil, satkerA.id).kekuranganFormasi, 4);
  });

  it("melebur JPT, ADMINISTRATOR, dan PENGAWAS menjadi satu pita Struktural", async () => {
    const hasil = await jalankan();
    const a = cariSatker(hasil, satkerA.id);
    const pita = a.anak.find((row) => row.label === "Struktural");

    assert.ok(pita, "pita Struktural harus ada");
    assert.equal(pita.kind, "PITA");
    assert.deepEqual(
      pita.anak.map((row) => row.id),
      ["formasi:f-adm", "formasi:f-jpt", "formasi:f-png"]
    );
    assert.equal(pita.jumlahPegawai, 3);
  });

  it("memecah FUNGSIONAL per jenjang menjadi pita terpisah", async () => {
    const hasil = await jalankan();
    const a = cariSatker(hasil, satkerA.id);

    const madya = a.anak.find((row) => row.label === "Fungsional Ahli Madya");
    const muda = a.anak.find((row) => row.label === "Fungsional Ahli Muda");
    assert.ok(madya && muda, "dua pita fungsional terpisah harus ada");
    assert.deepEqual(
      madya.anak.map((row) => row.id),
      ["formasi:f-fun-madya"]
    );
    assert.deepEqual(
      muda.anak.map((row) => row.id),
      ["formasi:f-fun-muda"]
    );
    assert.equal(muda.jumlahPegawai, 2);
  });

  it("memasukkan jenjang null maupun spasi kosong ke pita jenjang belum diisi", async () => {
    const hasil = await jalankan();
    const a = cariSatker(hasil, satkerA.id);

    const tanpa = a.anak.find(
      (row) => row.label === "Fungsional (jenjang belum diisi)"
    );
    assert.ok(tanpa, "pita fungsional tanpa jenjang harus ada");
    assert.deepEqual(
      tanpa.anak.map((row) => row.id),
      ["formasi:f-fun-tanpa-b", "formasi:f-fun-tanpa-a"]
    );
    assert.equal(tanpa.jumlahPegawai, 2);
  });

  it("mengurutkan pita secara deterministik meski urutan formasi masukan diacak", async () => {
    const acak = [...formasiA];
    for (let i = acak.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [acak[i], acak[j]] = [acak[j], acak[i]];
    }
    assert.notDeepEqual(
      acak.map((row) => row.id),
      formasiA.map((row) => row.id)
    );

    const [hasil1, hasil2] = await Promise.all([jalankan(), jalankan(acak)]);
    const label = (hasil: Awaited<ReturnType<typeof jalankan>>) =>
      cariSatker(hasil, satkerA.id).anak.map((row) => row.label);

    assert.deepEqual(label(hasil1), [
      "Struktural",
      "Fungsional Ahli Madya",
      "Fungsional Ahli Muda",
      "Fungsional (jenjang belum diisi)",
      "Pelaksana",
      "Belum terpetakan",
      "Konflik",
      "Tugas belajar",
      "Status tidak lengkap",
    ]);
    assert.deepEqual(label(hasil2), label(hasil1));
  });

  it("tidak merender formasi kosong, pita kosong, maupun cabang luar formasi kosong", async () => {
    const hasil = await jalankan();
    const a = cariSatker(hasil, satkerA.id);

    const semuaId = kumpulId(a);
    assert.ok(!semuaId.includes("formasi:f-pel-kosong"));

    const b = cariSatker(hasil, satkerB.id);
    assert.deepEqual(b.anak, []);
    assert.equal(b.jumlahPegawai, 0);
  });

  it("menampilkan keempat keranjang luar formasi dengan label dan urutan tetap", async () => {
    const hasil = await jalankan();
    const a = cariSatker(hasil, satkerA.id);

    const luar = a.anak.filter((row) => row.kind === "LUAR_FORMASI");
    assert.deepEqual(
      luar.map((row) => [row.id, row.label]),
      [
        [`luar:${satkerA.id}:belum-terpetakan`, "Belum terpetakan"],
        [`luar:${satkerA.id}:konflik`, "Konflik"],
        [`luar:${satkerA.id}:tugas-belajar`, "Tugas belajar"],
        [`luar:${satkerA.id}:status-tidak-lengkap`, "Status tidak lengkap"],
      ]
    );
    assert.deepEqual(
      luar[0].anak.map((row) => row.id),
      [
        `pegawai:${satkerA.id}:belum-terpetakan:pegawai-joko`,
        `pegawai:${satkerA.id}:belum-terpetakan:pegawai-gita`,
      ]
    );
  });

  it("mengonservasi jumlahPegawai: daun dihitung mandiri, bukan dari angka use case", async () => {
    const hasil = await jalankan();
    const a = cariSatker(hasil, satkerA.id);

    assertKonservasi(a);
    assert.equal(hitungDaun(a), 14);
    assert.equal(hitungDaun(cariSatker(hasil, satkerB.id)), 0);
    assert.equal(hitungDaun(cariSatker(hasil, satkerC.id)), 1);
  });

  it("tetap membuat node satker kosong dengan anak kosong", async () => {
    const hasil = await jalankan();
    const b = cariSatker(hasil, satkerB.id);

    assert.equal(b.kind, "SATKER");
    assert.equal(b.label, satkerB.nama);
    assert.deepEqual(b.anak, []);
    assert.equal(b.jumlahPegawai, 0);
    assert.equal(hasil.pohon.length, 3);
  });

  it("mengisi satkerMeta dari PetaSatker dan null-kan kepala satker yang tidak ditetapkan", async () => {
    const hasil = await jalankan();

    assert.equal(hasil.satkerMeta[satkerA.id].kepalaNama, "Andi Saputra");
    assert.equal(hasil.satkerMeta[satkerA.id].kepalaId, "pegawai-andi");
    assert.equal(hasil.satkerMeta[satkerB.id].kepalaId, null);
    assert.equal(hasil.satkerMeta[satkerB.id].kepalaNama, null);
    assert.equal(hasil.satkerMeta[satkerC.id].kepalaId, null);
    assert.equal(hasil.satkerMeta[satkerC.id].kepalaNama, null);
    assert.equal(hasil.satkerMeta[satkerC.id].kode, "6572");
  });

  it("menandai drift saat PetaSatker melaporkan alasan drift kepala", async () => {
    // PohonUnitKerja tidak menghitung ulang kelayakan — ia meneruskan
    // `alasanDriftKepala` yang sudah dihitung `PetaJabatan` (nilaiKelayakanKepala).
    const hasil = await jalankanDenganKepala({
      namaJabatanKepala: "Kepala BPS Provinsi",
      kepalaId: "pegawai-andi",
      namaKepala: "Andi Saputra",
      alasanDriftKepala: ["JABATAN_BERBEDA"],
    });

    assert.equal(hasil.satkerMeta[satkerA.id].drift, true);
    assert.equal(hasil.satkerMeta[satkerA.id].namaSlot, "Kepala BPS Provinsi");
  });

  it("tidak menandai drift saat alasanDriftKepala kosong", async () => {
    const hasil = await jalankanDenganKepala({
      namaJabatanKepala: "Kepala BPS Provinsi",
      kepalaId: "pegawai-andi",
      namaKepala: "Andi Saputra",
      alasanDriftKepala: [],
    });

    assert.equal(hasil.satkerMeta[satkerA.id].drift, false);
  });

  it("namaSlot null saat jabatan kepala belum ditentukan", async () => {
    const hasil = await jalankanDenganKepala({
      jabatanKepalaId: null,
      namaJabatanKepala: null,
      kepalaId: "pegawai-andi",
      namaKepala: "Andi Saputra",
      alasanDriftKepala: ["JABATAN_KEPALA_BELUM_DITENTUKAN"],
    });

    assert.equal(hasil.satkerMeta[satkerA.id].drift, true);
    assert.equal(hasil.satkerMeta[satkerA.id].namaSlot, null);
  });

  it("memasukkan unit tanpa kodeBps dan tanpa pegawai aktif ke unitTanpaData", async () => {
    const hasil = await jalankan();
    const idSatker = new Set(hasil.pohon.map((row) => row.id));

    assert.deepEqual(
      hasil.unitTanpaData,
      [{ id: "unit-x", code: "UX", name: "Unit Simulasi Tanpa Data", level: 2 }]
    );
    assert.ok(!hasil.unitTanpaData.some((row) => idSatker.has(`satker:${row.id}`)));
  });

  it("menjamin id node unik meski satu pegawai muncul di dua cabang", async () => {
    const hasil = await jalankan();
    const semuaId = hasil.pohon.flatMap((row) => kumpulId(row));

    assert.equal(new Set(semuaId).size, semuaId.length);
    assert.ok(
      semuaId.includes(`pegawai:${satkerA.id}:belum-terpetakan:pegawai-gita`) &&
        semuaId.includes("pegawai:f-fun-tanpa-a:pegawai-gita")
    );
  });

  it("menghitung ringkasan sesuai hitungan manual atas fixture", async () => {
    const hasil = await jalankan();

    assert.deepEqual(hasil.ringkasan, {
      totalSatker: 3,
      totalFormasi: 9,
      totalPegawai: 15,
      totalLuarFormasi: 5,
    });
    assert.equal(hasil.tahun, 2025);
    assert.deepEqual(hasil.tahunTersedia, [2024, 2025, 2026]);
  });
});

describe("sebab belum terpetakan di pohon", () => {
  const satkerRef = { id: "satker-sebab", nama: "BPS Sebab", kode: "9999" };

  function pegawaiTanpaPeta(
    id: string,
    alasan?: "ADA_KURSI_KOSONG" | "TANPA_KURSI_KOSONG" | "JABATAN_TIDAK_DIKENAL"
  ): PetaPegawai {
    return {
      ...pegawai(id, `Pegawai ${id}`, "Staf BPS Kabupaten/Kota", satkerRef, "BELUM_TERPETAKAN"),
      ...(alasan ? { alasanBelumTerpetakan: alasan } : {}),
    };
  }

  async function jalankanSebab(belumTerpetakan: PetaPegawai[]) {
    const useCase = new PohonUnitKerja(
      async () => ({
        ...petaJabatanPalsu(),
        satker: [satkerNode(satkerRef, [], { belumTerpetakan })],
      }),
      async () => unitKerjaPalsu
    );
    const hasil = unwrap(await useCase.execute({ tahun: 2025 }));
    return cariSatker(hasil, satkerRef.id).anak.find(
      (node) => node.label === "Belum terpetakan"
    );
  }

  it("meringkas cacah per sebab di keterangan keranjang", async () => {
    const keranjang = await jalankanSebab([
      pegawaiTanpaPeta("a", "ADA_KURSI_KOSONG"),
      pegawaiTanpaPeta("b", "JABATAN_TIDAK_DIKENAL"),
      pegawaiTanpaPeta("c", "JABATAN_TIDAK_DIKENAL"),
    ]);
    assert.equal(
      keranjang?.keterangan,
      "2 jabatan belum dikenali · 1 ada kursi kosong"
    );
    assert.equal(keranjang?.jumlahPegawai, 3);
  });

  it("membiarkan keterangan null saat sebab tidak tersedia", async () => {
    const keranjang = await jalankanSebab([
      pegawaiTanpaPeta("a"),
      pegawaiTanpaPeta("b"),
    ]);
    assert.equal(keranjang?.keterangan, null);
  });

  it("membawa sebab ke node pegawai untuk panel detail", async () => {
    const keranjang = await jalankanSebab([
      pegawaiTanpaPeta("a", "ADA_KURSI_KOSONG"),
    ]);
    assert.equal(keranjang?.anak[0].alasanBelumTerpetakan, "ADA_KURSI_KOSONG");
  });
});
