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

  it("menerima keanggotaan tanpa unit kerja/periode dan field tambahan (aditif)", () => {
    const item = { ...contoh.items[0], tim: { ...contoh.items[0]!.tim, unitKerja: null, periode: null }, ekstra: 1 };
    expect(KinaraSnapshotPageSchema.safeParse({ ...contoh, items: [item] }).success).toBe(true);
  });

  it("skema changes menerima entri TIM_DIHAPUS dengan tim", () => {
    const { tim, ...m } = contoh.items[0]!;
    const hal = { items: [{ cursor: "9", changeType: "TIM_DIHAPUS", occurredAt: "2026-11-18T00:00:00.000Z", membership: { ...m, tim: { ...tim, deletedAt: "2026-11-18T00:00:00.000Z" } } }], nextCursor: "9", hasMore: false };
    expect(KinaraChangesPageSchema.safeParse(hal).success).toBe(true);
  });
});
