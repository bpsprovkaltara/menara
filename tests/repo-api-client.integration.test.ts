import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaApiClientRepository } from "@/infrastructure/database/repositories/PrismaApiClientRepository";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";

describeRunIf(databaseUrlUji)("PrismaApiClientRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaApiClientRepository;
  const marker = `ApiD-${randomUUID()}`;
  const hash = () => randomUUID().replaceAll("-", "").repeat(2);
  const input = (suffix: string) => ({ name: `${marker}-${suffix}`, keyHash: hash(), keyPrefix: "mnr_sintetis", scopes: ["pegawai:read"], description: null, expiresAt: null, createdById: null });
  beforeAll(() => { prisma = bukaPrismaUji(); repo = new PrismaApiClientRepository(prisma); });
  afterAll(async () => {
    await prisma.apiClient.deleteMany({ where: { name: { startsWith: marker } } });
    await prisma.$disconnect();
  });

  it("mencari identitas dan hash, tanpa membocorkan hash pada JSON publik", async () => {
    const data = input("cari");
    const client = await repo.create({ ...data, description: "Data sintetis", expiresAt: new Date("2099-01-01") });
    for (const hasil of [client, await repo.findById(client.id), await repo.findByName(data.name), await repo.findByKeyHash(data.keyHash)]) {
      expect(hasil?.id).toBe(client.id);
      expect(hasil?.toJSON()).not.toHaveProperty("keyHash");
      expect(JSON.stringify(hasil)).not.toContain(data.keyHash);
      expect(hasil?.keyHashForPersistence).toBe(data.keyHash);
      expect(hasil?.toJSON()).toMatchObject({ description: "Data sintetis", scopes: ["pegawai:read"], expiresAt: new Date("2099-01-01"), isActive: true });
    }
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findByName(`${marker}-hilang`)).toBeNull();
    expect(await repo.findByKeyHash(hash())).toBeNull();
    expect((await prisma.apiClient.findUniqueOrThrow({ where: { id: client.id } })).keyHash).toBe(data.keyHash);
  });

  it("daftar mengurutkan tanggal pencabutan lalu nama, termasuk nonaktif dan belum dicabut", async () => {
    const awal = new Date("2020-01-01");
    const akhir = new Date("2021-01-01");
    const rows = await Promise.all([
      prisma.apiClient.create({ data: { ...input("urut-z"), revokedAt: awal, isActive: false } }),
      prisma.apiClient.create({ data: { ...input("urut-a"), revokedAt: awal } }),
      prisma.apiClient.create({ data: { ...input("urut-b"), revokedAt: akhir } }),
      repo.create(input("urut-null")),
    ]);
    const ids = rows.map((r) => r.id);
    // PostgreSQL menaruh NULL terakhir untuk ASC; repo tidak menyaring status client.
    expect((await repo.list()).filter((r) => ids.includes(r.id)).map((r) => r.id)).toEqual([rows[1].id, rows[0].id, rows[2].id, rows[3].id]);
  });

  it("touch, rotasi dan pencabutan benar-benar dipersistenkan tanpa mengganti identitas", async () => {
    const client = await repo.create(input("rotasi"));
    const at = new Date("2024-05-02T12:00:00Z");
    await repo.touchLastUsed(client.id, at);
    const terpakai = (await repo.findById(client.id))!;
    expect(terpakai.toJSON().lastUsedAt).toEqual(at);
    const baru = hash();
    await repo.save(terpakai.withNewKey({ keyHash: baru, keyPrefix: "mnr_uji_baru" }));
    const row = await prisma.apiClient.findUniqueOrThrow({ where: { id: client.id } });
    expect(row).toMatchObject({ name: client.name, keyHash: baru, keyPrefix: "mnr_uji_baru", lastUsedAt: null });
    expect(await repo.findByKeyHash(client.keyHashForPersistence)).toBeNull();
    await repo.save((await repo.findById(client.id))!.revoke(at));
    const dicabut = (await repo.findById(client.id))!;
    expect(dicabut.toJSON()).toMatchObject({ revokedAt: at, isActive: false });
    expect(dicabut.isUsable(at)).toBe(false);
  });

  it("konflik nama/hash dan target hilang dipetakan menjadi error domain", async () => {
    const data = input("unik");
    const client = await repo.create(data);
    await expect(repo.create({ ...input("lain"), name: data.name })).rejects.toBeInstanceOf(ConflictError);
    await expect(repo.create({ ...input("hash-sama"), keyHash: data.keyHash })).rejects.toBeInstanceOf(ConflictError);
    const kedua = await repo.create(input("unik-kedua"));
    await expect(repo.save(kedua.withNewKey({ keyHash: data.keyHash, keyPrefix: "mnr_uji" }))).rejects.toBeInstanceOf(ConflictError);
    await prisma.apiClient.delete({ where: { id: client.id } });
    await expect(repo.save(client)).rejects.toBeInstanceOf(NotFoundError);
    await expect(repo.touchLastUsed(randomUUID(), new Date())).rejects.toBeInstanceOf(NotFoundError);
  });

  it("list mendukung filter q dan status AKTIF/DICABUT", async () => {
    const aktif = await repo.create({ ...input("suaraku"), description: "Sinkronisasi pegawai" });
    const dicabut = await repo.create({ ...input("lama"), keyPrefix: `mnr_${marker.slice(-6)}` });
    await repo.save(dicabut.revoke(new Date("2024-06-01T00:00:00Z")));
    const ids = [aktif.id, dicabut.id];

    expect((await repo.list({ q: `${marker}-suaraku` })).filter((c) => ids.includes(c.id)).map((c) => c.id)).toEqual([aktif.id]);
    expect((await repo.list({ q: `mnr_${marker.slice(-6)}` })).filter((c) => ids.includes(c.id)).map((c) => c.id)).toEqual([dicabut.id]);
    expect((await repo.list({ status: "AKTIF" })).filter((c) => ids.includes(c.id)).map((c) => c.id)).toEqual([aktif.id]);
    expect((await repo.list({ status: "DICABUT" })).filter((c) => ids.includes(c.id)).map((c) => c.id)).toEqual([dicabut.id]);
  });
});
