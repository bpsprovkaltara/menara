/**
 * Modul: Core: pangkat.ts
 * Tanggung jawab: Tabel statis golongan ruang ke nama pangkat PNS (spec surat
 * tugas §9). Golongan di luar tabel, misalnya golongan PPPK, tidak dipetakan.
 */

const PANGKAT: Readonly<Record<string, string>> = {
  "I/a": "Juru Muda",
  "I/b": "Juru Muda Tk. I",
  "I/c": "Juru",
  "I/d": "Juru Tk. I",
  "II/a": "Pengatur Muda",
  "II/b": "Pengatur Muda Tk. I",
  "II/c": "Pengatur",
  "II/d": "Pengatur Tk. I",
  "III/a": "Penata Muda",
  "III/b": "Penata Muda Tk. I",
  "III/c": "Penata",
  "III/d": "Penata Tk. I",
  "IV/a": "Pembina",
  "IV/b": "Pembina Tk. I",
  "IV/c": "Pembina Utama Muda",
  "IV/d": "Pembina Utama Madya",
  "IV/e": "Pembina Utama",
};

/** Golongan mentah impor ("III/d", "iii.d", " III - d ") ke bentuk kunci "III/d"; null bila bukan bentuk itu. */
function kunciGolongan(golongan: string): string | null {
  const m = /^(IV|III|II|I)\s*[/.\-]?\s*([a-e])$/i.exec(golongan.trim());
  return m ? `${m[1]!.toUpperCase()}/${m[2]!.toLowerCase()}` : null;
}

/**
 * Teks pangkat pada surat: "Penata Muda Tk. I (III.b)". Golongan di luar tabel
 * dicetak apa adanya; golongan kosong menghasilkan string kosong.
 */
export function teksPangkat(golongan: string | null): string {
  const mentah = golongan?.trim() ?? "";
  const kunci = mentah ? kunciGolongan(mentah) : null;
  const nama = kunci ? PANGKAT[kunci] : undefined;
  return kunci && nama ? `${nama} (${kunci.replace("/", ".")})` : mentah;
}
