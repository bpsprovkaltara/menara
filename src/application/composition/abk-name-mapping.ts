import { prisma } from "@/infrastructure/database/prisma/client";
import { PrismaAbkNameMappingStore } from "@/infrastructure/database/repositories/PrismaAbkNameMappingStore";
import { KelolaPemetaanNama } from "@/core/use-cases/abk/KelolaPemetaanNama";

export function resolveKelolaPemetaanNama() { return new KelolaPemetaanNama(new PrismaAbkNameMappingStore(prisma)); }
