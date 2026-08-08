import { z } from "zod";

import { API_SCOPES } from "@/core/use-cases/api-client/CreateApiClient";

// Nama dipakai sebagai identitas client di log dan UI: batasi ke slug agar tidak
// ada spasi/karakter kontrol yang mengaburkan jejak audit.
export const createApiClientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[a-z0-9][a-z0-9-]*$/, "Nama hanya boleh huruf kecil, angka, dan tanda hubung"),
  description: z.string().trim().max(280).nullable().optional(),
  scopes: z.array(z.enum(API_SCOPES)).min(1),
  expiresAt: z.coerce.date().nullable().optional(),
});

export type CreateApiClientBody = z.infer<typeof createApiClientSchema>;
