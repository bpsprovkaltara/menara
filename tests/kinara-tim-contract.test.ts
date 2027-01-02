/** Uji kontrak: berkas contoh payload dari Kinara (kinara-app#55) lolos skema klien. */
import { describe, expect, it } from "bun:test";
import {
  KinaraSnapshotPageSchema,
  KinaraChangesPageSchema,
} from "../src/shared/validations/kinara-tim-sync.validation";
import contoh from "./fixtures/kinara/tim-keanggotaan-snapshot.example.json";

describe("kontrak Sync API tim Kinara", () => {
  it("contoh snapshot lolos skema", () => {
    const r = KinaraSnapshotPageSchema.safeParse(contoh);
    expect(r.success).toBe(true);
    expect(r.data!.items[0]!.pegawai.nip).toBe("199001012020011001");
  });

  it("menolak payload yang kehilangan field wajib", () => {
    const tanpaCursor = { ...contoh, snapshotCursor: undefined };
    expect(KinaraSnapshotPageSchema.safeParse(tanpaCursor).success).toBe(false);
    expect(KinaraSnapshotPageSchema.safeParse({ ...contoh, items: [{ ...contoh.items[0], sumber: "LAIN" }] }).success).toBe(false);
  });

  it("menolak bentuk payload lama: tanpa updatedAt, menaraUnitKerjaId, atau rentang periode", () => {
    const item = contoh.items[0]!;
    const lama = [
      { ...item, updatedAt: undefined },
      { ...item, tim: { ...item.tim, unitKerja: { ...item.tim.unitKerja, menaraUnitKerjaId: undefined } } },
      { ...item, tim: { ...item.tim, periode: { ...item.tim.periode, startDate: undefined } } },
    ];
    for (const i of lama) expect(KinaraSnapshotPageSchema.safeParse({ ...contoh, items: [i] }).success).toBe(false);
  });

  it("menerima keanggotaan tanpa unit kerja/periode dan field tambahan (aditif)", () => {
    const item = { ...contoh.items[0], tim: { ...contoh.items[0]!.tim, unitKerja: null, periode: null }, ekstra: 1 };
    expect(KinaraSnapshotPageSchema.safeParse({ ...contoh, items: [item] }).success).toBe(true);
  });

  it("entri changes memuat keadaan lengkap: tim dan pegawai wajib pada semua jenis", () => {
    const { tim, ...m } = contoh.items[0]!;
    const hal = { items: [{ cursor: "9", changeType: "TIM_DIHAPUS", occurredAt: "2026-11-18T00:00:00.000Z", membership: { ...m, tim: { ...tim, deletedAt: "2026-11-18T00:00:00.000Z" } } }], nextCursor: "9", hasMore: false };
    expect(KinaraChangesPageSchema.safeParse(hal).success).toBe(true);
    const entri = (membership: object) => ({ ...hal, items: [{ ...hal.items[0]!, changeType: "UBAH_STATUS", membership }] });
    expect(KinaraChangesPageSchema.safeParse(entri({ ...m, tim })).success).toBe(true);
    expect(KinaraChangesPageSchema.safeParse(entri(m)).success).toBe(false);
    expect(KinaraChangesPageSchema.safeParse(entri({ ...m, tim, pegawai: undefined })).success).toBe(false);
  });
});
