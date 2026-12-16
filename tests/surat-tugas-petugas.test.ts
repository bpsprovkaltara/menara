import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
  type DomainError,
} from "@/core/errors/domain-error";
import type { SatkerNaskahTermuat } from "@/core/repositories/IPembacaTiketQuery";
import type { Result } from "@/shared-kernel/result";
import type { INaskahSuratTugasRenderer } from "@/core/repositories/INaskahSuratTugasRenderer";
import type { DataSuratTugas } from "@/core/services/naskah-surat-tugas";
import {
  TEKS_NASKAH_DIBUKA,
  type IsianPetugas,
  type SuratTugasRow,
} from "@/core/services/surat-tugas";
import { periksaTransisiTiket } from "@/core/services/tiket-transisi";
import { BukaKunciSuratTugas } from "@/core/use-cases/layanan/BukaKunciSuratTugas";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import { SiapkanSuratTugas } from "@/core/use-cases/layanan/SiapkanSuratTugas";
import { SuntingSuratTugasPetugas } from "@/core/use-cases/layanan/SuntingSuratTugasPetugas";
import { UbahSuratTugas } from "@/core/use-cases/layanan/UbahSuratTugas";
import { UnduhNaskahSuratTugas } from "@/core/use-cases/layanan/UnduhNaskahSuratTugas";
import {
  KAB,
  KONTEKS_KAB_TERBUKA,
  PROV,
  KONTEKS_PROV_TERBUKA,
  buatFakeGerbangQuery,
  buatFakePembacaQuery,
  buatFakeTiketStore,
  dariRow,
  jam,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";
import { PEG_A, PEG_B, isianSurat } from "./helpers/surat-tugas-fixture";

const KEPALA = "kepala-1";
const pegawai = (id: string, nama: string, golongan: string) => ({
  pegawaiId: id,
  nama,
  nip: `NIP-${id.slice(0, 4)}`,
  golongan,
  jabatan: "Statistisi",
  unitKerjaNama: "BPS Kabupaten Bulungan",
});
const PEGAWAI = [pegawai(PEG_A, "Ani", "III/b"), pegawai(PEG_B, "Budi, S.E.", "III/a")];
const SATKER: Record<string, SatkerNaskahTermuat> = {
  [KAB]: { nama: "BPS Kabupaten Bulungan", kotaPenetapan: "Tanjung Selor", kepalaId: KEPALA, kepalaNama: "Kepala Uji, M.Si." },
};

const TERSIMPAN: SuratTugasRow = {
  ...isianSurat(),
  menimbang: "menimbang lama",
  mengingat: ["mengingat lama"],
  penerima: [
    { jenis: "PEGAWAI", pegawaiId: PEG_A, nama: "Ani lama", nomorInduk: "lama", golongan: "II/a", jabatan: "Jabatan lama" },
    { jenis: "MITRA", pegawaiId: null, nama: "Mitra Uji", nomorInduk: "7301", golongan: null, jabatan: "Pencacah" },
  ],
};

class RendererPalsu implements INaskahSuratTugasRenderer {
  data: DataSuratTugas[] = [];
  async render(data: DataSuratTugas) {
    this.data.push(data);
    return new Uint8Array([1, 2, 3]);
  }
}

function bangun(status: "TERBUKA" | "DIPROSES" = "DIPROSES", satker = SATKER, aktif = PEGAWAI) {
  const fake = buatFakeTiketStore([
    tiketFake({ id: "tiket-uuid-1", laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS", status, satkerId: KAB }),
  ]);
  fake.suratTugas.set("tiket-uuid-1", dariRow(structuredClone(TERSIMPAN)));
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery(
      {
        pemilik: pembaca("pemilik", KAB),
        "ptg-kab": pembaca("ptg-kab", KAB),
        orang: pembaca("orang", KAB),
      },
      [],
      aktif,
      satker,
    ),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV_TERBUKA }),
    jam,
  };
  return { deps, fake };
}

const isian = (ubah: Partial<IsianPetugas> = {}): IsianPetugas => ({
  ...isianSurat({
    penerima: [
      { jenis: "PEGAWAI", pegawaiId: PEG_A },
      { jenis: "MITRA", nama: "Mitra Uji", posisi: "Pencacah", sobatId: "7301" },
    ],
  }),
  menimbang: "menimbang baru",
  mengingat: ["mengingat baru"],
  nomor: "B-1/2026",
  tanggalSurat: "2026-12-10",
  penandatanganPegawaiId: null,
  penandatanganSebutan: null,
  ...ubah,
});

const sunting = (deps: ReturnType<typeof bangun>["deps"], userId: string, i = isian()) =>
  new SuntingSuratTugasPetugas(deps).execute({ userId, tiketId: "tiket-uuid-1", isian: i });
const siapkan = (deps: ReturnType<typeof bangun>["deps"], userId = "ptg-kab") =>
  new SiapkanSuratTugas(deps).execute({ userId, tiketId: "tiket-uuid-1" });

/** Isi baris dengan nomor dan tanggal, seperti setelah petugas menyuntingnya. */
const isiSisiPetugas = (fake: ReturnType<typeof bangun>["fake"], bagian = {}) => {
  const lama = fake.suratTugas.get("tiket-uuid-1")!;
  fake.suratTugas.set("tiket-uuid-1", { ...lama, nomor: "B-1/2026", tanggalSurat: "2026-12-10", ...bagian });
};

function galat(hasil: Result<unknown, DomainError>) {
  if (hasil.ok) throw new Error("seharusnya gagal");
  return hasil.error as DomainError & { details?: { alasan?: string } };
}

describe("SuntingSuratTugasPetugas", () => {
  it("petugas menyimpan semua isian selagi DIPROSES; audit tanpa isi", async () => {
    const { deps, fake } = bangun();
    assert.equal((await sunting(deps, "ptg-kab")).ok, true);
    const tulis = fake.diubahPetugas[0]!;
    assert.equal(tulis.petugas.nomor, "B-1/2026");
    assert.equal(tulis.petugas.menimbang, "menimbang baru");
    assert.deepEqual(tulis.audit.after, { jenisPermintaan: "SURAT_TUGAS", oleh: "PETUGAS" });
    assert.ok(!JSON.stringify(tulis.audit).includes("B-1/2026"));
  });

  it("pemohon dan orang lain tidak boleh; tiket TERBUKA atau terkunci ditolak", async () => {
    const { deps, fake } = bangun();
    assert.ok(galat(await sunting(deps, "pemilik")).constructor === AuthorizationError);
    assert.ok(galat(await sunting(deps, "orang")).constructor === NotFoundError);
    assert.equal(fake.diubahPetugas.length, 0);

    const terbuka = bangun("TERBUKA");
    assert.equal(galat(await sunting(terbuka.deps, "ptg-kab")).details?.alasan, "BUKAN_DIPROSES");

    const kunci = bangun();
    isiSisiPetugas(kunci.fake, { siapTtdPada: new Date() });
    const e = galat(await sunting(kunci.deps, "ptg-kab"));
    assert.ok(e instanceof ConflictError);
    assert.equal(e.details?.alasan, "SURAT_TUGAS_TERKUNCI");
  });

  it("pemohon tetap tidak dapat menyunting lewat jalur pemohon setelah DIPROSES", async () => {
    const { deps } = bangun();
    const hasil = await new UbahSuratTugas(deps).execute({ userId: "pemilik", tiketId: "tiket-uuid-1", suratTugas: isianSurat() });
    assert.ok(galat(hasil).constructor === ConflictError);
  });

  it("penandatangan selain kepala wajib bersebutan dan aktif; kepala dipilih = bawaan", async () => {
    const { deps, fake } = bangun();
    const tanpa = galat(await sunting(deps, "ptg-kab", isian({ penandatanganPegawaiId: PEG_B })));
    assert.equal(tanpa.details?.alasan, "PENANDATANGAN_SEBUTAN_WAJIB");
    const asing = galat(
      await sunting(deps, "ptg-kab", isian({ penandatanganPegawaiId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", penandatanganSebutan: "Plh." })),
    );
    assert.equal(asing.details?.alasan, "PENANDATANGAN_TIDAK_AKTIF");
    assert.equal(fake.diubahPetugas.length, 0);

    assert.equal((await sunting(deps, "ptg-kab", isian({ penandatanganPegawaiId: PEG_B, penandatanganSebutan: "Plh." }))).ok, true);
    assert.equal(fake.diubahPetugas[0]!.petugas.penandatanganSebutan, "Plh.");

    assert.equal((await sunting(deps, "ptg-kab", isian({ penandatanganPegawaiId: KEPALA, penandatanganSebutan: "Plt." }))).ok, true);
    assert.equal(fake.diubahPetugas[1]!.petugas.penandatanganPegawaiId, null);
    assert.equal(fake.diubahPetugas[1]!.petugas.penandatanganSebutan, null);
  });
});

describe("SiapkanSuratTugas", () => {
  it("menolak tanpa nomor, tanggal surat, atau kota penetapan, dan tidak menulis apa pun", async () => {
    const a = bangun();
    assert.equal(galat(await siapkan(a.deps)).details?.alasan, "NOMOR_WAJIB");
    const b = bangun();
    isiSisiPetugas(b.fake, { tanggalSurat: null });
    assert.equal(galat(await siapkan(b.deps)).details?.alasan, "TANGGAL_SURAT_WAJIB");
    const c = bangun("DIPROSES", { [KAB]: { ...SATKER[KAB], kotaPenetapan: null } });
    isiSisiPetugas(c.fake);
    const e = galat(await siapkan(c.deps));
    assert.ok(e instanceof ValidationError);
    assert.equal(e.details?.alasan, "KOTA_PENETAPAN_KOSONG");
    assert.equal(a.fake.dikunci.length + b.fake.dikunci.length + c.fake.dikunci.length, 0);
  });

  it("membaca ulang data pegawai, membekukan penandatangan, mencatat nomor, dan tidak mengubah mitra", async () => {
    const { deps, fake } = bangun("DIPROSES", SATKER, [pegawai(PEG_A, "Ani Baru, S.ST.", "III/d")]);
    isiSisiPetugas(fake);
    assert.equal((await siapkan(deps)).ok, true);
    const kunci = fake.dikunci[0]!;
    assert.equal(kunci.penandatanganNama, "Kepala Uji, M.Si.");
    assert.equal(kunci.penandatanganPegawaiId, KEPALA);
    assert.equal(kunci.entri, "Naskah siap ditandatangani. Nomor: B-1/2026.");
    assert.deepEqual(kunci.penerima[0], {
      jenis: "PEGAWAI",
      pegawaiId: PEG_A,
      nama: "Ani Baru, S.ST.",
      nomorInduk: `NIP-${PEG_A.slice(0, 4)}`,
      golongan: "III/d",
      jabatan: "Statistisi BPS Kabupaten Bulungan",
    });
    assert.deepEqual(kunci.penerima[1], TERSIMPAN.penerima[1]);
    assert.deepEqual(kunci.audit.after, { jenisPermintaan: "SURAT_TUGAS", siapTtd: true });
    assert.ok(!JSON.stringify(kunci.audit).includes("B-1/2026"));
    // Kunci kedua ditolak.
    assert.equal(galat(await siapkan(deps)).details?.alasan, "SURAT_TUGAS_TERKUNCI");
  });

  it("pegawai yang tak lagi aktif menggagalkan kunci; Plh. disimpan beserta namanya", async () => {
    const tak = bangun("DIPROSES", SATKER, []);
    isiSisiPetugas(tak.fake);
    assert.equal(galat(await siapkan(tak.deps)).details?.alasan, "PEGAWAI_TIDAK_AKTIF");

    const plh = bangun();
    isiSisiPetugas(plh.fake, { penandatanganPegawaiId: PEG_B, penandatanganSebutan: "Plh." });
    assert.equal((await siapkan(plh.deps)).ok, true);
    assert.equal(plh.fake.dikunci[0]!.penandatanganNama, "Budi, S.E.");
    assert.equal(plh.fake.dikunci[0]!.penandatanganSebutan, "Plh.");
  });

  it("hanya petugas penjawab, dan hanya selagi DIPROSES", async () => {
    const a = bangun();
    isiSisiPetugas(a.fake);
    assert.ok(galat(await siapkan(a.deps, "pemilik")).constructor === AuthorizationError);
    const b = bangun("TERBUKA");
    isiSisiPetugas(b.fake);
    assert.ok(galat(await siapkan(b.deps)).constructor === ConflictError);
  });
});

describe("BukaKunciSuratTugas", () => {
  it("membuka kunci, mencatat entri tanpa isi di audit, dan mengizinkan sunting lagi", async () => {
    const { deps, fake } = bangun();
    isiSisiPetugas(fake, { siapTtdPada: new Date(), penandatanganNama: "Beku" });
    const buka = new BukaKunciSuratTugas(deps);
    assert.ok(galat(await buka.execute({ userId: "pemilik", tiketId: "tiket-uuid-1" })).constructor === AuthorizationError);
    assert.equal((await buka.execute({ userId: "ptg-kab", tiketId: "tiket-uuid-1" })).ok, true);
    assert.deepEqual(fake.dibukaKunci, ["tiket-uuid-1"]);
    assert.equal(fake.suratTugas.get("tiket-uuid-1")!.siapTtdPada, null);
    assert.equal(fake.suratTugas.get("tiket-uuid-1")!.penandatanganNama, null);
    assert.equal((await sunting(deps, "ptg-kab")).ok, true);
    assert.equal(galat(await buka.execute({ userId: "ptg-kab", tiketId: "tiket-uuid-1" })).details?.alasan, "SURAT_TUGAS_TIDAK_TERKUNCI");
    assert.equal(TEKS_NASKAH_DIBUKA, "Naskah dibuka kembali untuk perbaikan");
  });
});

describe("UnduhNaskahSuratTugas", () => {
  const unduh = (deps: ReturnType<typeof bangun>["deps"], userId: string, r = new RendererPalsu()) =>
    new UnduhNaskahSuratTugas(deps, r).execute({ userId, tiketId: "tiket-uuid-1" });

  it("petugas penjawab mendapat DOCX bernama tanpa nama orang; draf mencetak titik-titik", async () => {
    const { deps } = bangun();
    const r = new RendererPalsu();
    const hasil = await unduh(deps, "ptg-kab", r);
    assert.ok(hasil.ok);
    assert.equal(hasil.value.namaTampil, "surat-tugas-tiket-uu.docx");
    assert.equal(hasil.value.mimeType, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    assert.equal(r.data[0]!.nomor, "………………");
    assert.equal(r.data[0]!.penandatangan, "Kepala Uji, M.Si.");
  });

  it("naskah terkunci memakai nama penandatangan beku walau kepala berganti", async () => {
    const { deps, fake } = bangun("DIPROSES", { [KAB]: { ...SATKER[KAB], kepalaNama: "Kepala Baru" } });
    isiSisiPetugas(fake, { siapTtdPada: new Date(), penandatanganNama: "Kepala Lama" });
    const r = new RendererPalsu();
    assert.ok((await unduh(deps, "ptg-kab", r)).ok);
    assert.equal(r.data[0]!.penandatangan, "Kepala Lama");
  });

  it("pemilik dan orang lain mendapat 404 seragam; status selain DIPROSES ditolak", async () => {
    const { deps } = bangun();
    const r = new RendererPalsu();
    for (const userId of ["pemilik", "orang"]) {
      const e = galat(await unduh(deps, userId, r));
      assert.ok(e instanceof NotFoundError, userId);
      assert.equal(e.message, "Tiket tidak ditemukan");
    }
    assert.equal(r.data.length, 0);
    assert.ok(galat(await unduh(bangun("TERBUKA").deps, "ptg-kab")).constructor === ConflictError);
  });
});

describe("GetTiket sisi petugas", () => {
  it("hak ubah petugas hanya selagi DIPROSES dan belum dikunci; pemohon tidak melihat nomor", async () => {
    const { deps, fake } = bangun();
    isiSisiPetugas(fake);
    const muat = async (userId: string) => {
      const h = await new GetTiket(deps).execute({ userId, tiketId: "tiket-uuid-1" });
      assert.ok(h.ok);
      return h.value;
    };
    const petugas = await muat("ptg-kab");
    assert.equal(petugas.bolehUbahSuratTugas, true);
    assert.equal(petugas.bolehSiapkanNaskah, true);
    assert.equal(petugas.suratTugas?.nomor, "B-1/2026");
    const pemilik = await muat("pemilik");
    assert.equal(pemilik.bolehUbahSuratTugas, false);
    assert.equal(pemilik.bolehSiapkanNaskah, false);
    assert.equal(pemilik.suratTugas?.nomor, null);
    isiSisiPetugas(fake, { siapTtdPada: new Date() });
    assert.equal((await muat("ptg-kab")).bolehUbahSuratTugas, false);
  });
});

describe("transisi generik surat tugas", () => {
  it("rute status tidak dapat mengabulkan SURAT_TUGAS, hanya unggah naskah final", () => {
    for (const dari of ["TERBUKA", "DIPROSES"] as const) {
      assert.equal(
        periksaTransisiTiket({ laci: "PERMINTAAN", jenis: "SURAT_TUGAS", dari, ke: "DIKABULKAN", aktor: "PENJAWAB", catatan: "x", adaLampiranPetugas: true }),
        "TIDAK_TERDAFTAR",
      );
    }
  });
});
