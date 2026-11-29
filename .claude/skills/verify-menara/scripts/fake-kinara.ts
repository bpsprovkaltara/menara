#!/usr/bin/env bun
/**
 * Kinara palsu untuk verify-menara: melayani Sync API tim (snapshot dan changes)
 * dari contoh payload `tests/fixtures/kinara/`. BUKAN Kinara asli: hanya membuktikan
 * sisi Menara. Jalankan dari root checkout. Pemakaian: `fake-kinara.ts <port> <nip-pegawai-demo>`; kunci dari
 * env `FAKE_KINARA_KEY`. Hentikan dengan SIGTERM.
 */
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const [portArg, nip] = process.argv.slice(2);
const key = process.env.FAKE_KINARA_KEY;
if (!portArg || !nip || !key) throw new Error("pemakaian: FAKE_KINARA_KEY=... fake-kinara.ts <port> <nip>");

const contoh = JSON.parse(
  readFileSync(path.resolve("tests/fixtures/kinara/tim-keanggotaan-snapshot.example.json"), "utf8"),
) as { items: Array<Record<string, unknown> & { tim: Record<string, unknown> }>; snapshotCursor: string };

const pertama = { ...contoh.items[0], pegawai: { nip, menaraPegawaiId: null } };
// Keanggotaan kedua (sudah berakhir) di tim lain, supaya riwayat memuat lebih dari satu baris.
const kedua = {
  ...pertama,
  id: "66666666-6666-4666-8666-666666666666",
  timId: "77777777-7777-4777-8777-777777777777",
  isKetua: false,
  tanggalMulai: "2025-02-01T00:00:00.000Z",
  tanggalSelesai: "2025-12-31T00:00:00.000Z",
  tim: { ...pertama.tim, id: "77777777-7777-4777-8777-777777777777", name: "Tim Lama", periode: { id: "88888888-8888-4888-8888-888888888888", name: "Periode 2025", year: 2025 } },
};

const server = createServer((req, res) => {
  const kirim = (status: number, badan: unknown) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(badan));
  };
  if (req.headers.authorization !== `Bearer ${key}`) return kirim(401, { error: "unauthorized" });
  const { pathname } = new URL(req.url ?? "/", "http://x");
  if (pathname === "/api/v1/sync/tim/keanggotaan/snapshot") {
    return kirim(200, { items: [pertama, kedua], snapshotCursor: contoh.snapshotCursor, nextAfterId: null, hasMore: false });
  }
  if (pathname === "/api/v1/sync/tim/keanggotaan/changes") return kirim(200, { items: [], nextCursor: "cursor-palsu-1", hasMore: false });
  return kirim(404, { error: "not found" });
});
server.listen(Number(portArg), "127.0.0.1", () => console.log(`READY fake-kinara http://127.0.0.1:${portArg}`));
process.on("SIGTERM", () => process.exit(0));
