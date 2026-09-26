/**
 * Modul: Core use-cases: KatalogJabatan.ts
 * Tanggung jawab: Baca dan kelola katalog jabatan kanonis beserta aliasnya.
 *
 * Katalog ini yang membuat "Statistisi Ahli Pertama" jadi satu hal, bukan enam
 * string terpisah di enam satker. Karena itu ia harus bisa dikelola dari UI —
 * kalau menambah jabatan atau ejaan baru butuh migrasi, orang akan kembali
 * mengetik nama bebas dan masalahnya terulang.
 */

import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { JenisJabatan } from "@/generated/prisma/enums";
import type {
  IKatalogJabatanStore,
  KatalogJabatanRow,
} from "@/core/repositories/IKatalogJabatanStore";
import {
  deriveJenisJabatan,
  deriveJenjang,
  derivePimpinanUnit,
  deriveRumpunJabatan,
  kandidatNamaJabatan,
  normalisasiAlias,
} from "@/shared/utils/jabatan";

export type JabatanRingkas = KatalogJabatanRow;

export class ListKatalogJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(
    filter: { search?: string } = {}
  ): Promise<Result<JabatanRingkas[], DomainError>> {
    const search = filter.search?.trim();
    return ok(await this.store.listJabatan(search || undefined));
  }
}

export interface BuatJabatanInput {
  nama: string;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  jenisJabatan?: JenisJabatan;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  pimpinanUnit?: boolean;
}

export class BuatJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(input: BuatJabatanInput): Promise<Result<{ id: string }, DomainError>> {
    const nama = kandidatNamaJabatan(input.nama);
    if (!nama) {
      return err(
        new ValidationError(
          `"${input.nama}" bukan nama jabatan — teks seperti "Staf" atau "Fungsional Umum" adalah keterangan, bukan jabatan.`
        )
      );
    }

    const bentrok = await this.store.findJabatanByNama(nama);
    if (bentrok) {
      return err(new ConflictError(`Jabatan "${nama}" sudah ada di katalog.`));
    }

    const jenjangNama = deriveJenjang(nama);
    const jenjang = jenjangNama
      ? await this.store.findJenjangIdByNama(jenjangNama)
      : null;

    const dibuat = await this.store.insertJabatanDenganAlias({
      nama,
      rumpun: deriveRumpunJabatan(nama),
      jenisJabatan: input.jenisJabatan ?? deriveJenisJabatan(nama),
      jenjangJabatanId: jenjang?.id ?? null,
      pimpinanUnit: input.pimpinanUnit ?? derivePimpinanUnit(nama),
      aliasKanonis: normalisasiAlias(nama),
    });

    return ok(dibuat);
  }
}

export class UbahAktifJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(
    id: string,
    aktif: boolean
  ): Promise<Result<{ id: string; aktif: boolean }, DomainError>> {
    const row = await this.store.findPemakaianJabatan(id);
    if (!row) return err(new NotFoundError(`Jabatan "${id}" tidak ditemukan.`));

    // Menonaktifkan jabatan yang masih dipakai ditolak, dengan menyebut siapa
    // pemakainya — bukan cascade, dan bukan penolakan tanpa penjelasan.
    if (!aktif && row.satkerPemakai.length > 0) {
      const satker = [...new Set(row.satkerPemakai)].join(", ");
      return err(
        new ConflictError(
          `Jabatan "${row.nama}" masih dipakai ${row.jumlahFormasi} formasi (${satker}). ` +
            "Pindahkan atau hapus formasi itu lebih dulu."
        )
      );
    }

    return ok(await this.store.setAktifJabatan(id, aktif));
  }
}

export class TambahAliasJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(
    jabatanId: string,
    aliasMentah: string
  ): Promise<Result<{ id: string; alias: string }, DomainError>> {
    const alias = normalisasiAlias(aliasMentah);
    if (!alias) return err(new ValidationError("Alias tidak boleh kosong."));

    const jabatan = await this.store.findJabatanById(jabatanId);
    if (!jabatan) {
      return err(new NotFoundError(`Jabatan "${jabatanId}" tidak ditemukan.`));
    }

    const bentrok = await this.store.findAliasRefByAlias(alias);
    if (bentrok) {
      return err(
        new ConflictError(
          `Alias "${alias}" sudah menunjuk jabatan "${bentrok.jabatan.nama}".`
        )
      );
    }

    return ok(
      await this.store.insertAlias({ jabatanId, alias, sumber: "manual" })
    );
  }
}

export class HapusAliasJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(aliasId: string): Promise<Result<null, DomainError>> {
    const row = await this.store.findAliasById(aliasId);
    if (!row) return err(new NotFoundError(`Alias "${aliasId}" tidak ditemukan.`));

    // Alias yang sama dengan nama kanonisnya adalah jalur resolusi utama;
    // menghapusnya membuat impor berikutnya gagal mengenali jabatan itu.
    if (row.alias === normalisasiAlias(row.jabatan.nama)) {
      return err(
        new ConflictError(
          "Alias ini adalah bentuk kanonis jabatannya dan tidak bisa dihapus."
        )
      );
    }

    await this.store.deleteAliasById(aliasId);
    return ok(null);
  }
}

/**
 * Menautkan jabatan lama ke nomenklatur penggantinya. Tidak mengubah data
 * lain: formasi dan riwayat lama tetap menunjuk nama lama, karena SK dan Kepka
 * memang menyebut nama itu.
 */
export class TetapkanPenggantiJabatan {
  constructor(private readonly store: IKatalogJabatanStore) {}

  async execute(
    id: string,
    penggantiId: string | null
  ): Promise<Result<{ id: string; digantikanOlehId: string | null }, DomainError>> {
    const jabatan = await this.store.findJabatanUntukPengganti(id);
    if (!jabatan) {
      return err(new NotFoundError(`Jabatan "${id}" tidak ditemukan.`));
    }

    if (penggantiId === null) {
      return ok(await this.store.setPenggantiJabatan(id, null));
    }

    if (penggantiId === id) {
      return err(
        new ValidationError("Jabatan tidak bisa digantikan oleh dirinya sendiri.")
      );
    }

    const pengganti = await this.store.findJabatanUntukPengganti(penggantiId);
    if (!pengganti) {
      return err(new NotFoundError(`Jabatan "${penggantiId}" tidak ditemukan.`));
    }
    if (!pengganti.aktif) {
      return err(
        new ValidationError(
          `"${pengganti.nama}" sudah nonaktif — pengganti harus jabatan yang masih aktif.`
        )
      );
    }

    // Telusuri rantai pengganti. Bila kembali ke jabatan ini, tautannya
    // melingkar dan tidak ada nomenklatur akhir yang bisa ditunjuk.
    const dikunjungi = new Set<string>([id, pengganti.id]);
    let kursor = pengganti.digantikanOlehId;
    while (kursor) {
      if (kursor === id) {
        return err(
          new ConflictError(
            "Rantai pengganti tidak boleh melingkar — pilih nomenklatur terakhir."
          )
        );
      }
      if (dikunjungi.has(kursor)) break;
      dikunjungi.add(kursor);
      const berikutnya = await this.store.findJabatanUntukPengganti(kursor);
      kursor = berikutnya?.digantikanOlehId ?? null;
    }

    return ok(await this.store.setPenggantiJabatan(id, penggantiId));
  }
}
