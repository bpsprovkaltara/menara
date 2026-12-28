/**
 * Modul: API: /api/webhook/new-reminder
 * Tanggung jawab: Callback hasil kirim WhatsApp. Di luar matcher `proxy.ts`; satu-satunya
 * kredensial adalah `X-Signature` (HMAC-SHA256 atas body mentah). Body memuat nomor telepon:
 * jangan disimpan atau dicatat ke log.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { AuthenticationError } from "@/core/errors/domain-error";
import { resolveCatatHasilPesanWaUseCase } from "@/application/composition/pesan-wa";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";

export const runtime = "nodejs";

const Callback = z.object({
  id: z.string().min(1),
  status: z.enum(["SENT", "FAILED", "EXPIRED"]),
  error: z.string().nullish(),
});

function tandaTanganCocok(body: string, header: string | null): boolean {
  const secret = process.env.NEW_REMINDER_WEBHOOK_SECRET?.trim();
  if (!secret || !header) return false;
  const harapan = Buffer.from(`sha256=${createHmac("sha256", secret).update(body).digest("hex")}`);
  const diterima = Buffer.from(header);
  return diterima.length === harapan.length && timingSafeEqual(diterima, harapan);
}

export async function POST(req: Request) {
  return withErrorMapping(async () => {
    // Callback asli di bawah 5 KB; tolak sebelum badan dibaca ke memori.
    if (Number(req.headers.get("content-length") ?? 0) > 16_384) throw new ValidationError("Callback terlalu besar");
    const body = await req.text();
    if (!tandaTanganCocok(body, req.headers.get("x-signature"))) throw new AuthenticationError();
    const parsed = Callback.safeParse(parseJson(body));
    if (!parsed.success) throw new ValidationError("Callback tidak valid");
    const { id, status, error } = parsed.data;
    return ok(unwrap(await resolveCatatHasilPesanWaUseCase().execute({ notifikasiId: id, status, galat: error ?? null })));
  });
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}
