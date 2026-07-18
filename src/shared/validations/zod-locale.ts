/**
 * Modul: Validasi: zod-locale.ts
 * Tanggung jawab: Set pesan error Zod ke bahasa Indonesia (locale bawaan Zod v4).
 * Cukup di-import sekali (side effect) sebelum schema dipakai — lihat
 * `with-error-mapping.ts` untuk sisi server.
 */

import { z } from "zod";
import { id } from "zod/locales";

z.config(id());
