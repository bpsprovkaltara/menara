/**
 * Modul: Core use-cases: PohonUnitKerja.ts
 * Tanggung jawab: Transformasi hasil PetaJabatan + daftar unit kerja menjadi
 *   pohon satker → pita jabatan → formasi → pegawai untuk bagan organisasi.
 *   Use case murni: semua akses data masuk lewat loader yang diinjeksi.
 */

import type { DomainError } from "@/core/errors/domain-error";
import type {
  PetaFormasi,
  PetaJabatanResult,
  PetaPegawai,
  PetaSatker,
} from "@/core/use-cases/abk/PetaJabatan";
import { JenisJabatan } from "@/generated/prisma/enums";
import { ok, type Result } from "@/shared-kernel/result";

export type PohonNodeKind =
  | "SATKER"
  | "PITA"
  | "FORMASI"
  | "PEGAWAI"
  | "LUAR_FORMASI"
  | "TANPA_DATA";

export interface PohonNode {
  /**
   * Unik lintas seluruh pohon — dipakai view sebagai kunci peta `id → node`
   * saat menerjemahkan klik pada bagan menjadi isi panel detail. Jalur induk
   * ikut masuk ke id karena satu pegawai bisa muncul di dua cabang sekaligus
   * (mis. konflik penugasan).
   */
  id: string;
  kind: PohonNodeKind;
  label: string;
  /** Baris kedua di panel detail; `null` bila tidak ada yang perlu disebut. */
  keterangan: string | null;
  /** Agregat jumlah daun PEGAWAI di subtree node ini. */
  jumlahPegawai: number;
  anak: PohonNode[];
  /** Hanya untuk node PEGAWAI — panel detail; tidak pernah masuk label bagan. */
  nip?: string | null;
  /** Hanya untuk node PEGAWAI — status pemetaan (TERPETAKAN, KONFLIK, dst.). */
  statusPemetaan?: string | null;
}

export interface PohonPegawaiOption {
  id: string;
  namaLengkap: string;
}

export interface PohonSatkerMeta {
  unitKerjaId: string;
  nama: string;
  kode: string | null;
  kepalaId: string | null;
  kepalaNama: string | null;
  /** Kandidat kepala untuk drawer: pegawai satker ini saja. */
  pegawaiOptions: PohonPegawaiOption[];
}

export interface PohonUnitKerjaResult {
  tahun: number;
  tahunTersedia: number[];
  /** Satu node SATKER per satker; view membungkusnya dengan akar semu. */
  pohon: PohonNode[];
  /** Diindeks `unitKerjaId`, dipakai panel detail dan drawer kepala. */
  satkerMeta: Record<string, PohonSatkerMeta>;
  ringkasan: {
    totalSatker: number;
    totalFormasi: number;
    totalPegawai: number;
    totalLuarFormasi: number;
  };
  /** Unit kerja yang tidak muncul di pohon (tanpa kodeBps dan pegawai aktif). */
  unitTanpaData: Array<{ id: string; code: string; name: string; level: number }>;
}

export type PetaJabatanLoader = (tahun?: number) => Promise<PetaJabatanResult>;

export interface UnitKerjaRingkas {
  id: string;
  code: string;
  name: string;
  level: number;
  kepalaId: string | null;
  kepalaNama: string | null;
}

export type UnitKerjaLoader = () => Promise<UnitKerjaRingkas[]>;

interface PitaKey {
  kunci: string;
  label: string;
  urutan: number;
}

const JENIS_STRUKTURAL: ReadonlyArray<JenisJabatan> = [
  JenisJabatan.JPT,
  JenisJabatan.ADMINISTRATOR,
  JenisJabatan.PENGAWAS,
];

function pitaDariFormasi(formasi: PetaFormasi): PitaKey {
  if (JENIS_STRUKTURAL.includes(formasi.jenisJabatan)) {
    return { kunci: "struktural", label: "Struktural", urutan: 0 };
  }
  if (formasi.jenisJabatan === JenisJabatan.FUNGSIONAL) {
    const jenjang = formasi.jenjangJabatan?.trim();
    return jenjang
      ? { kunci: `fungsional:${jenjang}`, label: `Fungsional ${jenjang}`, urutan: 1 }
      : {
          kunci: "fungsional:tanpa-jenjang",
          label: "Fungsional (jenjang belum diisi)",
          urutan: 2,
        };
  }
  return { kunci: "pelaksana", label: "Pelaksana", urutan: 3 };
}

function nodePegawai(id: string, row: PetaPegawai): PohonNode {
  return {
    id,
    kind: "PEGAWAI",
    label: row.namaLengkap,
    keterangan: row.jabatan,
    jumlahPegawai: 1,
    anak: [],
    nip: row.nip,
    statusPemetaan: row.status,
  };
}

function bandingLabel(left: PohonNode, right: PohonNode): number {
  return left.label.localeCompare(right.label, "id-ID");
}

function bangunSatker(
  satker: PetaSatker
): { node: PohonNode; totalFormasi: number; totalLuarFormasi: number } {
  const pita = new Map<string, { key: PitaKey; anak: PohonNode[] }>();
  let totalFormasi = 0;

  for (const row of satker.formasi) {
    if (row.pegawai.length === 0) continue;
    const key = pitaDariFormasi(row);
    const anak = row.pegawai.map((pegawai) =>
      nodePegawai(`pegawai:${row.id}:${pegawai.id}`, pegawai)
    );
    const nodeFormasi: PohonNode = {
      id: `formasi:${row.id}`,
      kind: "FORMASI",
      label: row.namaJabatan,
      keterangan: `${row.existingAktual} dari ${row.kebutuhan} kebutuhan terisi`,
      jumlahPegawai: anak.length,
      anak,
    };
    totalFormasi += 1;
    const grup = pita.get(key.kunci) ?? { key, anak: [] };
    grup.anak.push(nodeFormasi);
    pita.set(key.kunci, grup);
  }

  const anakSatker: PohonNode[] = [...pita.values()]
    .map(({ key, anak }) => ({
      node: {
        id: `pita:${satker.id}:${key.kunci}`,
        kind: "PITA" as const,
        label: key.label,
        keterangan: null,
        jumlahPegawai: 0,
        anak: anak.sort(bandingLabel),
      },
      urutan: key.urutan,
      label: key.label,
    }))
    .sort(
      (left, right) =>
        left.urutan - right.urutan || left.label.localeCompare(right.label, "id-ID")
    )
    .map(({ node }) => {
      node.jumlahPegawai = node.anak.reduce((sum, anak) => sum + anak.jumlahPegawai, 0);
      return node;
    });

  let totalLuarFormasi = 0;
  for (const [keranjang, kunci, label] of [
    ["belumTerpetakan", "belum-terpetakan", "Belum terpetakan"],
    ["konflik", "konflik", "Konflik"],
    ["tugasBelajar", "tugas-belajar", "Tugas belajar"],
    ["statusTidakLengkap", "status-tidak-lengkap", "Status tidak lengkap"],
  ] as const) {
    const isi = satker[keranjang];
    if (isi.length === 0) continue;
    const anak = isi.map((row) =>
      nodePegawai(`pegawai:${satker.id}:${kunci}:${row.id}`, row)
    );
    totalLuarFormasi += anak.length;
    anakSatker.push({
      id: `luar:${satker.id}:${kunci}`,
      kind: "LUAR_FORMASI",
      label,
      keterangan: null,
      jumlahPegawai: anak.length,
      anak,
    });
  }

  const node: PohonNode = {
    id: `satker:${satker.id}`,
    kind: "SATKER",
    label: satker.nama,
    keterangan: satker.kode,
    jumlahPegawai: anakSatker.reduce((sum, anak) => sum + anak.jumlahPegawai, 0),
    anak: anakSatker,
  };
  return { node, totalFormasi, totalLuarFormasi };
}

function kumpulkanPegawaiOptions(satker: PetaSatker): PohonPegawaiOption[] {
  const olehId = new Map<string, PohonPegawaiOption>();
  const tambah = (pegawai: PetaPegawai) =>
    olehId.set(pegawai.id, { id: pegawai.id, namaLengkap: pegawai.namaLengkap });
  for (const row of satker.formasi) row.pegawai.forEach(tambah);
  satker.belumTerpetakan.forEach(tambah);
  satker.konflik.forEach(tambah);
  satker.tugasBelajar.forEach(tambah);
  satker.statusTidakLengkap.forEach(tambah);
  return [...olehId.values()].sort((left, right) =>
    left.namaLengkap.localeCompare(right.namaLengkap, "id-ID")
  );
}

export class PohonUnitKerja {
  constructor(
    private readonly loadPetaJabatan: PetaJabatanLoader,
    private readonly loadUnitKerja: UnitKerjaLoader
  ) {}

  async execute(
    filter: { tahun?: number } = {}
  ): Promise<Result<PohonUnitKerjaResult, DomainError>> {
    const [peta, unitKerja] = await Promise.all([
      this.loadPetaJabatan(filter.tahun),
      this.loadUnitKerja(),
    ]);

    const unitKerjaById = new Map(unitKerja.map((row) => [row.id, row]));
    const pohon: PohonNode[] = [];
    const satkerMeta: Record<string, PohonSatkerMeta> = {};
    const ringkasan = { totalSatker: 0, totalFormasi: 0, totalPegawai: 0, totalLuarFormasi: 0 };

    for (const satker of peta.satker) {
      const unit = unitKerjaById.get(satker.id);
      const meta: PohonSatkerMeta = {
        unitKerjaId: satker.id,
        nama: satker.nama,
        kode: satker.kode,
        kepalaId: unit?.kepalaId ?? null,
        kepalaNama: unit?.kepalaNama ?? null,
        pegawaiOptions: kumpulkanPegawaiOptions(satker),
      };
      const { node, totalFormasi, totalLuarFormasi } = bangunSatker(satker);
      pohon.push(node);
      satkerMeta[satker.id] = meta;
      ringkasan.totalSatker += 1;
      ringkasan.totalFormasi += totalFormasi;
      ringkasan.totalPegawai += node.jumlahPegawai;
      ringkasan.totalLuarFormasi += totalLuarFormasi;
    }

    const idSatker = new Set(peta.satker.map((satker) => satker.id));
    const unitTanpaData = unitKerja
      .filter((row) => !idSatker.has(row.id))
      .map(({ id, code, name, level }) => ({ id, code, name, level }));

    return ok({
      tahun: peta.tahun,
      tahunTersedia: peta.tahunTersedia,
      pohon,
      satkerMeta,
      ringkasan,
      unitTanpaData,
    });
  }
}
