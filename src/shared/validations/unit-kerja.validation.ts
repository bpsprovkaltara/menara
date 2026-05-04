import { z } from "zod";

export const createUnitKerjaSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(255),
  level: z.number().int().min(1).max(10),
  parentId: z.string().uuid().nullable().optional(),
  kepalaId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().optional(),
  createdById: z.string().uuid().nullable().optional(),
});

export const updateUnitKerjaSchema = z.object({
  code: z.string().min(1).max(20).optional(),
  name: z.string().min(1).max(255).optional(),
  level: z.number().int().min(1).max(10).optional(),
  parentId: z.string().uuid().nullable().optional(),
  kepalaId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().optional(),
});

export const listUnitKerjaSchema = z.object({
  search: z.string().optional(),
  parentId: z.string().uuid().optional(),
  level: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateUnitKerjaInput = z.infer<typeof createUnitKerjaSchema>;
export type UpdateUnitKerjaInput = z.infer<typeof updateUnitKerjaSchema>;
export type ListUnitKerjaInput = z.infer<typeof listUnitKerjaSchema>;
