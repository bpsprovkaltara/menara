import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  ValidationError,
  type DomainError,
} from "@/core/errors/domain-error";
import type { Result } from "@/shared-kernel/result";
import { TEKS_NASKAH_FINAL, tahapSuratTugas } from "@/core/services/surat-tugas";
import { periksaTransisiTiket } from "@/core/services/tiket-transisi";
import { UbahStatusTiket } from "@/core/use-cases/layanan/UbahStatusTiket";
import { UnggahNaskahFinal } from "@/core/use-cases/layanan/UnggahNaskahFinal";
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
  lampiranFake,
  pembaca,
  tiketFake,
} from "./helpers/layanan-fakes";
import { isianSurat } from "./helpers/surat-tugas-fixture";

const SURAT = { ...isianSurat(), menimbang: "menimbang", mengingat: ["mengingat"], penerima: [] };

const TIKET = "tiket-uuid-1";
const KUNCI = new Date("2026-12-10T02:00:00Z");

function bangun(status: "TERBUKA" | "DIPROSES" = "DIPROSES", siapTtdPada: Date | null = KUNCI) {
  const fake = buatFakeTiketStore([
    tiketFake({ id: TIKET, laci: "PERMINTAAN", jenisPermintaan: "SURAT_TUGAS", status, satkerId: KAB }),
  ]);
  fake.suratTugas.set(TIKET, { ...dariRow(SURAT), siapTtdPada });
  const deps = {
    tiket: fake.store,
    pembaca: buatFakePembacaQuery({
      pemilik: pembaca("pemilik", KAB),
      "ptg-kab": pembaca("ptg-kab", KAB),
      "ptg-prov": pembaca("ptg-prov", PROV),
      "admin-prov": pembaca("admin-prov", PROV, { adminProvinsi: true }),
      orang: pembaca("orang", KAB),
    }),
    gerbang: buatFakeGerbangQuery({ [KAB]: KONTEKS_KAB_TERBUKA, [PROV]: KONTEKS_PROV_TERBUKA }),
    jam,
  };
  return { deps, fake };
}

const unggah = (
  deps: ReturnType<typeof bangun>["deps"],
  lampiran = [lampiranFake()],
  userId = "ptg-kab",
) => new UnggahNaskahFinal(deps).execute({ userId, tiketId: TIKET, lampiran });

const galat = <T>(r: Result<T, DomainError>): DomainError & { details?: { alasan?: string } } => {
  assert.equal(r.ok, false);
  return (r as { error: DomainError }).error as DomainError & { details?: { alasan?: string } };
};

describe("UnggahNaskahFinal", () => {
  it("satu PDF pada naskah terkunci: DIKABULKAN, tiket ditutup, tanpa nama berkas di audit", async () => {
    const { deps, fake } = bangun();
    assert.equal((await unggah(deps)).ok, true);
    const tulis = fake.diselesaikan[0]!;
    assert.equal(tulis.entri, TEKS_NASKAH_FINAL);
    assert.equal(tulis.siapTtdPadaDibaca.getTime(), KUNCI.getTime());
    assert.equal(tulis.lampiran.mimeType, "application/pdf");
    assert.deepEqual(tulis.audit.before, { status: "DIPROSES" });
    assert.deepEqual(tulis.audit.after, { status: "DIKABULKAN", jenisPermintaan: "SURAT_TUGAS" });
    assert.ok(!JSON.stringify(tulis.audit).includes("sk.pdf"));
    assert.equal(fake.tiket.get(TIKET)!.status, "DIKABULKAN");
    // Unggahan kedua: tiket sudah ditutup.
    assert.ok(galat(await unggah(deps)) instanceof ConflictError);
    assert.equal(fake.diselesaikan.length, 1);
  });

  it("bukan tepat satu PDF ditolak tanpa menulis", async () => {
    const { deps, fake } = bangun();
    for (const lampiran of [
      [],
      [lampiranFake({ mimeType: "image/png" })],
      [lampiranFake({ mimeType: "image/jpeg" })],
      [lampiranFake({ mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })],
      [lampiranFake(), lampiranFake()],
    ]) {
      assert.ok(galat(await unggah(deps, lampiran)) instanceof ValidationError);
    }
    assert.equal(galat(await unggah(deps, [lampiranFake({ mimeType: "image/png" })])).details?.alasan, "NASKAH_FINAL_HARUS_PDF");
    assert.equal(fake.diselesaikan.length, 0);
    assert.equal(fake.tiket.get(TIKET)!.status, "DIPROSES");
  });

  it("naskah belum dikunci atau tiket belum DIPROSES ditolak 409", async () => {
    const a = bangun("DIPROSES", null);
    const e = galat(await unggah(a.deps));
    assert.ok(e instanceof ConflictError);
    assert.equal(e.details?.alasan, "BELUM_DIKUNCI");
    const b = bangun("TERBUKA");
    assert.equal(galat(await unggah(b.deps)).details?.alasan, "BUKAN_DIPROSES");
    assert.equal(a.fake.diselesaikan.length + b.fake.diselesaikan.length, 0);
  });

  it("hanya petugas penjawab: pemilik dan admin pembaca 403, orang luar 404", async () => {
    const { deps, fake } = bangun();
    assert.ok(galat(await unggah(deps, [lampiranFake()], "pemilik")) instanceof AuthorizationError);
    assert.ok(galat(await unggah(deps, [lampiranFake()], "admin-prov")) instanceof AuthorizationError);
    assert.ok(galat(await unggah(deps, [lampiranFake()], "ptg-prov")) instanceof NotFoundError);
    assert.ok(galat(await unggah(deps, [lampiranFake()], "orang")) instanceof NotFoundError);
    assert.equal(fake.diselesaikan.length, 0);
  });

  it("kunci dibuka (atau dikunci ulang) setelah dibaca: CAS menolak, tiket tetap DIPROSES", async () => {
    const { deps, fake } = bangun();
    const asli = fake.store.selesaikanSuratTugas;
    // Menyela tepat setelah use case membaca naskah: petugas membuka kunci lalu mengunci ulang.
    fake.store.selesaikanSuratTugas = async (input) => {
      fake.suratTugas.set(TIKET, { ...fake.suratTugas.get(TIKET)!, siapTtdPada: new Date("2026-12-10T03:00:00Z") });
      return asli(input);
    };
    const e = galat(await unggah(deps));
    assert.ok(e instanceof ConflictError);
    assert.equal(e.details?.alasan, "STATUS_SUDAH_BERUBAH");
    assert.equal(fake.diselesaikan.length, 0);
    assert.equal(fake.tiket.get(TIKET)!.status, "DIPROSES");
  });
});

describe("DIKABULKAN untuk SURAT_TUGAS hanya lewat unggah naskah final", () => {
  it("tabel transisi menolak DIKABULKAN dari TERBUKA dan DIPROSES", () => {
    for (const dari of ["TERBUKA", "DIPROSES"] as const) {
      assert.equal(
        periksaTransisiTiket({
          laci: "PERMINTAAN",
          jenis: "SURAT_TUGAS",
          dari,
          ke: "DIKABULKAN",
          aktor: "PENJAWAB",
          catatan: "ok",
          adaLampiranPetugas: true,
        }),
        "TIDAK_TERDAFTAR",
      );
    }
  });

  it("route status generik (UbahStatusTiket) menolak dan tidak menulis", async () => {
    const { deps, fake } = bangun();
    const hasil = await new UbahStatusTiket(deps).execute({
      userId: "ptg-kab",
      tiketId: TIKET,
      ke: "DIKABULKAN",
      catatan: "selesai",
    });
    assert.ok(galat(hasil) instanceof ValidationError);
    assert.equal(fake.tulis.length, 0);
    assert.equal(fake.tiket.get(TIKET)!.status, "DIPROSES");
  });
});

describe("tahapSuratTugas", () => {
  it("diturunkan dari status dan waktu kunci", () => {
    assert.equal(tahapSuratTugas("TERBUKA", null), "DIAJUKAN");
    assert.equal(tahapSuratTugas("DIPROSES", null), "DIPROSES");
    assert.equal(tahapSuratTugas("DIPROSES", KUNCI), "SIAP_TTD");
    assert.equal(tahapSuratTugas("DIKABULKAN", KUNCI), "SELESAI");
    assert.equal(tahapSuratTugas("DITOLAK", KUNCI), "DITOLAK");
    assert.equal(tahapSuratTugas("DIBATALKAN", null), "DIBATALKAN");
  });
});
