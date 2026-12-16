import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaSistemPageQuery } from "@/infrastructure/database/repositories/PrismaSistemPageQuery";

describeRunIf(databaseUrlUji)("PrismaSistemPageQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaSistemPageQuery;
  const marker = `SistemD-${randomUUID()}`;
  const userIds: string[] = Array.from({ length: 4 }, () => randomUUID());
  const logIds: string[] = Array.from({ length: 5 }, () => randomUUID());
  beforeAll(async () => {
    prisma = bukaPrismaUji(); repo = new PrismaSistemPageQuery(prisma);
    await prisma.user.createMany({ data: userIds.map((id, i) => ({ id, email: `${id}@test.example`, password: "hash-sintetis-bukan-kredensial", name: `${marker}-${3-i}`, isActive: i !== 2, deletedAt: i === 3 ? new Date("2024-01-01") : null })) });
    await prisma.userRole.createMany({ data: [{ userId: userIds[0], role: "ADMIN" }, { userId: userIds[0], role: "PEGAWAI" }] });
    await prisma.auditLog.createMany({ data: logIds.map((id, i) => ({ id, entity: i === 4 ? `${marker}-lain` : marker, entityId: randomUUID(), action: i === 3 ? "DELETE" as const : "CREATE" as const, actorId: userIds[0], catatan: `Catatan ${i}`, occurredAt: new Date(Date.UTC(2024, 0, i+1)) })) });
  });
  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { id: { in: logIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("audit memadukan filter entity/action, urutan terbaru, paginasi, dan total sebelum limit", async () => {
    const filter = { entity: marker, action: "CREATE", page: 1, pageSize: 2 };
    const pertama = await repo.findAuditLogPage(filter);
    expect(pertama.total).toBe(3);
    expect(pertama.rows).toEqual([2, 1].map((i) => ({ id: logIds[i], entity: marker, action: "CREATE", actorId: userIds[0], catatan: `Catatan ${i}`, occurredAt: new Date(Date.UTC(2024, 0, i+1)) })));
    const kedua = await repo.findAuditLogPage({ ...filter, page: 2 });
    expect(kedua.total).toBe(3);
    expect(kedua.rows.map((r) => r.id)).toEqual([logIds[0]]);
    expect((await repo.findAuditLogPage({ ...filter, page: 3 })).rows).toEqual([]);
    const tanpaAction = await repo.findAuditLogPage({ entity: marker, page: 1, pageSize: 10 });
    expect(tanpaAction.total).toBe(4);
    expect(tanpaAction.rows.map((r) => r.id)).toEqual([logIds[3], logIds[2], logIds[1], logIds[0]]);
    const tanpaEntity = await repo.findAuditLogPage({ page: 1, pageSize: 100 });
    expect(tanpaEntity.rows.filter((r) => logIds.includes(r.id))).toHaveLength(5);
    expect((await repo.findAuditLogPage({ entity: `${marker}-hilang`, page: 1, pageSize: 2 }))).toEqual({ rows: [], total: 0 });
  });
  it("lookup nama hanya ID diminta termasuk pengguna terhapus, kosong tidak membaca seluruh tabel", async () => {
    expect(await repo.findUserNamesByIds([])).toEqual(new Map());
    expect(await repo.findUserNamesByIds([userIds[0], userIds[3], randomUUID()])).toEqual(new Map([[userIds[0], `${marker}-3`], [userIds[3], `${marker}-0`]]));
  });
  it("daftar pengguna menyaring terhapus, mendahulukan aktif lalu nama serta memetakan role tanpa password", async () => {
    const rows = (await repo.listPengguna()).filter((r) => userIds.includes(r.id));
    expect(rows.map((r) => r.id)).toEqual([userIds[1], userIds[0], userIds[2]]);
    expect(rows[1]).toEqual({ id: userIds[0], name: `${marker}-3`, email: `${userIds[0]}@test.example`, isActive: true, roles: expect.arrayContaining(["ADMIN", "PEGAWAI"]), pegawaiId: null });
    expect(rows[1].roles).toHaveLength(2);
    expect(rows[0].roles).toEqual([]);

    const cariNama = (await repo.listPengguna({ q: `${marker}-3` })).filter((r) => userIds.includes(r.id));
    expect(cariNama.map((r) => r.id)).toEqual([userIds[0]]);

    const filterRole = (await repo.listPengguna({ role: "ADMIN" })).filter((r) => userIds.includes(r.id));
    expect(filterRole.map((r) => r.id)).toEqual([userIds[0]]);

    const filterNonaktif = (await repo.listPengguna({ isActive: false })).filter((r) => userIds.includes(r.id));
    expect(filterNonaktif.map((r) => r.id)).toEqual([userIds[2]]);
  });
});
