import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import PizZip from "pizzip";
import {
  PENERIMA_MAKS_DI_BADAN,
  TEKS_TERLAMPIR,
  susunDataSuratTugas,
  type DataSuratTugas,
} from "@/core/services/naskah-surat-tugas";
import { teksPangkat } from "@/core/services/pangkat";
import {
  MENGINGAT_BAWAAN,
  MENIMBANG_BAWAAN,
  type PenerimaSuratTugas,
  type SuratTugasTermuat,
} from "@/core/services/surat-tugas";
import { DocxtemplaterSuratTugasRenderer } from "@/infrastructure/naskah/DocxtemplaterSuratTugasRenderer";

const SATKER = { nama: "BPS Provinsi Kalimantan Utara", kotaPenetapan: "Tanjung Selor" };

const pegawai = (i: number, golongan: string | null = "III/b"): PenerimaSuratTugas => ({
  jenis: "PEGAWAI",
  pegawaiId: `p${i}`,
  nama: `Pegawai Uji ${i}, S.Tr.Stat.`,
  nomorInduk: "199001012015011001",
  golongan,
  jabatan: "Statistisi Ahli Pertama BPS Provinsi Kalimantan Utara",
});
const mitra = (i: number, sobatId: string | null): PenerimaSuratTugas => ({
  jenis: "MITRA",
  pegawaiId: null,
  nama: `Mitra Uji ${i}`,
  nomorInduk: sobatId,
  golongan: null,
  jabatan: "Petugas Pencacah Lapangan",
});

function surat(sebagian: Partial<SuratTugasTermuat> = {}): SuratTugasTermuat {
  return {
    kegiatan: "Pelatihan",
    lokasi: "Daring",
    tanggalMulai: "2026-11-02",
    tanggalSelesai: "2026-11-06",
    untuk: "Mengikuti pelatihan tanggal 2 s.d 6 November 2026",
    rujukanPengirim: null,
    rujukanNomor: null,
    rujukanTanggal: null,
    menimbang: MENIMBANG_BAWAAN,
    mengingat: [...MENGINGAT_BAWAAN],
    penerima: [pegawai(1)],
    nomor: "B-001/UJI/2026",
    tanggalSurat: "2026-10-30",
    penandatanganPegawaiId: null,
    penandatanganSebutan: null,
    penandatanganNama: null,
    siapTtdPada: null,
    ...sebagian,
  };
}

describe("teksPangkat", () => {
  it("memetakan golongan ke pangkat, menerima pemisah dan huruf apa pun", () => {
    assert.equal(teksPangkat("III/b"), "Penata Muda Tk. I (III.b)");
    assert.equal(teksPangkat(" iv . e "), "Pembina Utama (IV.e)");
    assert.equal(teksPangkat("I/a"), "Juru Muda (I.a)");
  });
  it("mencetak golongan di luar tabel apa adanya, dan kosong bila tak ada", () => {
    assert.equal(teksPangkat("IX"), "IX");
    assert.equal(teksPangkat("V/a"), "V/a");
    assert.equal(teksPangkat(""), "");
    assert.equal(teksPangkat(null), "");
  });
});

describe("susunDataSuratTugas", () => {
  it("lima orang tercantum di badan surat, tanpa lampiran", () => {
    const d = susunDataSuratTugas(
      surat({ penerima: Array.from({ length: PENERIMA_MAKS_DI_BADAN }, (_, i) => pegawai(i + 1)) }),
      SATKER,
      "Kepala Uji",
    );
    assert.equal(d.terlampir, false);
    assert.equal(d.kepada.length, 5);
    assert.equal(d.lampiran.length, 0);
    assert.equal(
      d.kepada[0]!.teks,
      "Pegawai Uji 1, S.Tr.Stat.\nNIP. 199001012015011001 / Penata Muda Tk. I (III.b)\nStatistisi Ahli Pertama BPS Provinsi Kalimantan Utara",
    );
  });

  it("enam orang: 'terlampir' di badan dan tabel lampiran bernomor", () => {
    const d = susunDataSuratTugas(
      surat({ penerima: [...Array.from({ length: 5 }, (_, i) => pegawai(i + 1)), mitra(6, "3174001")] }),
      SATKER,
      "Kepala Uji",
    );
    assert.equal(d.terlampir, true);
    assert.deepEqual(d.kepada, [{ teks: TEKS_TERLAMPIR }]);
    assert.equal(d.lampiran.length, 6);
    assert.deepEqual(d.lampiran[0], {
      no: 1,
      nama: "Pegawai Uji 1, S.Tr.Stat.",
      nomorInduk: "199001012015011001",
      pangkat: "Penata Muda Tk. I (III.b)",
      jabatan: "Statistisi Ahli Pertama BPS Provinsi Kalimantan Utara",
    });
    assert.deepEqual(d.lampiran[5], {
      no: 6,
      nama: "Mitra Uji 6",
      nomorInduk: "3174001",
      pangkat: "Mitra Statistik",
      jabatan: "Petugas Pencacah Lapangan",
    });
  });

  it("mitra: SOBAT ID bila ada, 'Mitra Statistik' saja bila tidak", () => {
    const d = susunDataSuratTugas(surat({ penerima: [mitra(1, "3174001"), mitra(2, null)] }), SATKER, "K");
    assert.equal(d.kepada[0]!.teks, "Mitra Uji 1\nSOBAT ID. 3174001 / Mitra Statistik\nPetugas Pencacah Lapangan");
    assert.equal(d.kepada[1]!.teks, "Mitra Uji 2\nMitra Statistik\nPetugas Pencacah Lapangan");
  });

  it("pegawai: golongan di luar tabel dicetak sendiri, golongan kosong dihilangkan", () => {
    const d = susunDataSuratTugas(surat({ penerima: [pegawai(1, "IX"), pegawai(2, "")] }), SATKER, "K");
    assert.match(d.kepada[0]!.teks, /^.*\nNIP\. 199001012015011001 \/ IX\n/);
    assert.match(d.kepada[1]!.teks, /^.*\nNIP\. 199001012015011001\n/);
  });

  it("rujukan menjadi butir Mengingat terakhir, dengan penutup yang rapi", () => {
    const tanpa = susunDataSuratTugas(surat(), SATKER, "K");
    assert.equal(tanpa.mengingat.length, 1);
    assert.match(tanpa.mengingat[0]!.teks, /Badan Pusat Statistik\.$/);

    const dengan = susunDataSuratTugas(
      surat({
        mengingat: ["Butir satu;", "Butir dua."],
        rujukanPengirim: "Surat Direktur Sintetis",
        rujukanNomor: "B-002/UJI/2026",
        rujukanTanggal: "2026-10-27",
      }),
      SATKER,
      "K",
    );
    assert.deepEqual(dengan.mengingat, [
      { no: 1, teks: "Butir satu;" },
      { no: 2, teks: "Butir dua;" },
      { no: 3, teks: "Surat Direktur Sintetis Nomor: B-002/UJI/2026 tanggal 27 Oktober 2026." },
    ]);
  });

  it("penandatangan Plh.: sebutan di depan jabatan; tanpa sebutan bila kepala", () => {
    const plh = susunDataSuratTugas(surat({ penandatanganSebutan: "Plh." }), SATKER, "Pejabat Uji");
    assert.equal(plh.jabatanTtd1, "Plh. Kepala Badan Pusat Statistik");
    assert.equal(plh.jabatanTtd2, "Provinsi Kalimantan Utara");
    assert.equal(plh.penandatangan, "Pejabat Uji");
    const kepala = susunDataSuratTugas(surat(), SATKER, "Kepala Uji");
    assert.equal(kepala.jabatanTtd1, "Kepala Badan Pusat Statistik");
  });

  it("kop dan tempat, tanggal: huruf kapital, tanggal Indonesia, titik-titik sebelum diisi", () => {
    const d = susunDataSuratTugas(surat(), SATKER, "K");
    assert.equal(d.kop1, "BADAN PUSAT STATISTIK");
    assert.equal(d.kop2, "PROVINSI KALIMANTAN UTARA");
    assert.equal(d.tempatTanggal, "Tanjung Selor, 30 Oktober 2026");
    const kosong = susunDataSuratTugas(
      surat({ nomor: null, tanggalSurat: null }),
      { ...SATKER, kotaPenetapan: null },
      "K",
    );
    assert.equal(kosong.nomor, "………………");
    assert.equal(kosong.tempatTanggal, "………………, ………………");
  });
});

describe("DocxtemplaterSuratTugasRenderer", () => {
  const renderer = new DocxtemplaterSuratTugasRenderer();

  async function teksDokumen(d: DataSuratTugas): Promise<{ teks: string; xml: string }> {
    const xml = new PizZip(await renderer.render(d)).file("word/document.xml")!.asText();
    // Satu entri per paragraf, bagian teks digabung; "\n" dalam nilai menjadi <w:br/>.
    const teks = xml
      .split("</w:p>")
      .map((p) => (p.replace(/<w:br\/>/g, "\n").match(/<w:t[^>]*>[^<]*<\/w:t>|\n/g) ?? []).join(""))
      .map((p) => p.replace(/<[^>]+>/g, ""))
      .join("\n");
    return { teks, xml };
  }

  it("memuat semua bagian surat, satu paragraf per orang dan per butir Mengingat", async () => {
    const d = susunDataSuratTugas(
      surat({
        penerima: [pegawai(1), mitra(2, "3174001")],
        penandatanganSebutan: "Plt.",
        rujukanPengirim: "Surat Direktur",
        rujukanNomor: "B-1",
        rujukanTanggal: "2026-10-27",
      }),
      SATKER,
      "Pejabat Uji",
    );
    const { teks, xml } = await teksDokumen(d);
    for (const harus of [
      "BADAN PUSAT STATISTIK",
      "PROVINSI KALIMANTAN UTARA",
      "NOMOR : B-001/UJI/2026",
      "Menimbang",
      "Mengingat",
      "Memberi Tugas",
      "Pegawai Uji 1, S.Tr.Stat.\nNIP. 199001012015011001 / Penata Muda Tk. I (III.b)",
      "Mitra Uji 2\nSOBAT ID. 3174001 / Mitra Statistik\nPetugas Pencacah Lapangan",
      "2.Surat Direktur Nomor: B-1 tanggal 27 Oktober 2026.",
      "Tanjung Selor, 30 Oktober 2026",
      "Plt. Kepala Badan Pusat Statistik",
      "Pejabat Uji",
    ]) {
      assert.ok(teks.includes(harus), `tidak ada: ${harus}\n${teks}`);
    }
    assert.ok(!teks.includes("LAMPIRAN SURAT TUGAS"));
    assert.ok(!/[{}]/.test(teks.replace(/\n/g, "")), "tag templat tersisa");
    assert.ok(xml.includes("<w:drawing>"), "logo hilang");
  });

  it("lebih dari lima orang: 'terlampir' dan halaman lampiran dengan satu baris per orang", async () => {
    const d = susunDataSuratTugas(
      surat({ penerima: Array.from({ length: 6 }, (_, i) => pegawai(i + 1)) }),
      SATKER,
      "K",
    );
    const { teks, xml } = await teksDokumen(d);
    assert.ok(teks.includes(TEKS_TERLAMPIR));
    assert.ok(teks.includes("LAMPIRAN SURAT TUGAS"));
    assert.ok(teks.includes("NIP/SOBAT ID") && teks.includes("Jabatan/Posisi"));
    assert.equal((teks.match(/Pegawai Uji \d, S\.Tr\.Stat\./g) ?? []).length, 6);
    assert.ok(!teks.includes("NIP. 199001012015011001 /"), "orang masih tercetak di badan surat");
    // 4 baris label-isi, 1 baris judul kolom, dan satu baris per orang.
    assert.equal((xml.match(/<w:tr[ >]/g) ?? []).length, 4 + 1 + 6);
  });

  it("meng-escape teks pengguna dan membuang karakter kontrol", async () => {
    const jahat = `<w:p>&</w:p> {#x}{@raw} "'`;
    const d = susunDataSuratTugas(
      surat({
        untuk: `${jahat}\u0001ok`,
        menimbang: jahat,
        penerima: [{ ...pegawai(1), nama: jahat }],
      }),
      SATKER,
      jahat,
    );
    const { xml } = await teksDokumen(d);
    assert.ok(xml.includes("&lt;w:p&gt;&amp;&lt;/w:p&gt;"), "tanda < & > harus ter-escape");
    assert.ok(!xml.includes("<w:p>&"), "markup pengguna lolos");
    assert.ok(!xml.includes("\u0001"));
    assert.ok(xml.includes("{#x}{@raw}"), "tag dalam nilai tidak boleh ditafsirkan");
  });
});
