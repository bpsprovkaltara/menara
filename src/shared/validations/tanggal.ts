import { z } from "zod";

/**
 * Required date as `yyyy-MM-dd`, ISO string, or Date. Plain `z.coerce.date()`
 * turns null into new Date(null) = 1970-01-01 instead of rejecting it.
 */
export const tanggalWajib = () =>
  z.union([z.string().min(1), z.date()]).pipe(z.coerce.date());
