/**
 * Modul: HTTP adapter: api-response.ts
 * Tanggung jawab: Helper response sukses untuk route API.
 */

import { NextResponse } from "next/server";

type Meta = Record<string, unknown>;

/** Adapter HTTP: ok. */
export function ok<T>(data: T, meta?: Meta): NextResponse {
  return NextResponse.json(meta ? { success: true, data, ...meta } : { success: true, data });
}

/** Adapter HTTP: created. */
export function created<T>(data: T): NextResponse {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

/** Adapter HTTP: noContent. */
export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

/** RFC 6266/5987: fallback ASCII ditambah `filename*` UTF-8 yang di-percent-encode. */
function contentDisposition(nama: string, jenis: "attachment" | "inline"): string {
  const ascii = nama.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const utf8 = encodeURIComponent(nama).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${jenis}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

/**
 * Adapter HTTP: unduhan biner (lampiran tiket). `attachment` kecuali pemanggil
 * meminta `inline` (hanya untuk tipe yang aman dirender); selalu `nosniff` dan
 * tipe dari server, bukan dari klien. Gambar inline diberi CSP `sandbox`.
 */
export function binary(
  body: Uint8Array<ArrayBuffer>,
  opsi: { mimeType: string; namaTampil: string; disposisi?: "attachment" | "inline" },
): NextResponse {
  const jenis = opsi.disposisi ?? "attachment";
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": opsi.mimeType,
      "Content-Length": String(body.byteLength),
      "Content-Disposition": contentDisposition(opsi.namaTampil, jenis),
      ...(jenis === "inline" && opsi.mimeType.startsWith("image/")
        ? { "Content-Security-Policy": "sandbox; default-src 'none'" }
        : {}),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
