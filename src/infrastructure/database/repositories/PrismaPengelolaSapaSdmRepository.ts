import { IPengelolaSapaSdmRepository } from "@/core/repositories/IPengelolaSapaSdmRepository";
import type { PrismaClient } from "@/generated/prisma/client";

export class PrismaPengelolaSapaSdmRepository implements IPengelolaSapaSdmRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listUserIds(): Promise<string[]> {
    const rows = await this.prisma.pengelolaSapaSdm.findMany({
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }

  async isPengelola(userId: string): Promise<boolean> {
    const row = await this.prisma.pengelolaSapaSdm.findUnique({
      where: { userId },
    });
    return row !== null;
  }

  async add(userId: string): Promise<void> {
    await this.prisma.pengelolaSapaSdm.upsert({
      where: { userId },
      create: { id: crypto.randomUUID(), userId },
      update: {},
    });
  }

  async remove(userId: string): Promise<void> {
    await this.prisma.pengelolaSapaSdm.deleteMany({ where: { userId } });
  }
}
