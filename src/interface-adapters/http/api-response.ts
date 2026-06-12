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
