# Retire `existing` Manual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove `KebutuhanPegawai.existing` (the manually-typed "terisi" count copied from the ABK workbook) all the way down to the database schema, and delete every feature that compares it against the actual headcount computed from `PenugasanJabatan`. After this plan, "how many are filled" has exactly one source everywhere in the app: live-computed actual assignments.

**Architecture:** Pure subtraction across existing layers — no new abstractions. Work bottom-up: schema → domain entity/use case → Prisma repositories → Zod validation/routes → UI → ABK import pipeline (parser → plan builder → database writer) → ADR/docs → tests. Each task keeps the repo compiling and (where a test exists) green.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Prisma 7.8 (`@prisma/adapter-pg`), Zod v4, react-hook-form, Vitest 4.

**Spec:** `docs/superpowers/specs/2026-08-31-retire-existing-manual-design.md` — this plan implements it task-by-task; read both when executing a task.

## Global Constraints

- Aplikasi belum di-deploy — tidak ada data produksi untuk dijaga; migrasi boleh drop kolom langsung, tanpa backward-compat shim (spec §2.5, §7).
- Jangan mengubah `KebutuhanPegawai.kebutuhan` (alokasi tahunan) — hanya `existing` yang dihapus (spec §2.3).
- Jangan menyentuh `RekonsiliasiPegawaiPanel` (`src/app/(dashboard)/perencanaan/formasi/[id]/rekonsiliasi-pegawai-panel.tsx`) — fitur berbeda, di luar lingkup (spec §7).
- Jangan bercampur dengan perubahan working tree lain yang sedang berjalan di branch ini (breadcrumb global, `InsightBand` Ringkasan Perencanaan) — commit per task hanya file yang task itu sebut.
- `db:migrate`/`db:generate`/`db:seed` mengubah state eksternal — verifikasi `DATABASE_URL` mengarah ke DB dev/test lokal sebelum menjalankan (`AGENTS.md`).
- Integration test database hanya `menara_test` di localhost — jangan pernah arahkan ke `menara_dev`.
- `GET /api/v1/dashboard/rekap-abk` tetap ada; hanya field `validasi` di response-nya yang hilang (spec §3 keputusan #8) — jangan hapus route-nya.

---

## Task 1: Schema migration + seed fix

**Files:**
- Modify: `prisma/schema.prisma:550`
- Modify: `prisma/seed.ts:90-101,264-278`
- Test: none (schema change; verified by `pnpm type-check` + `pnpm db:seed` against `menara_dev` in a later manual step, and by every later task's test suite compiling against the regenerated client)

**Interfaces:**
- Consumes: nothing from earlier tasks (first task).
- Produces: Prisma Client without `KebutuhanPegawai.existing`. Every later task assumes this field no longer exists on `prisma.kebutuhanPegawai` rows.

- [ ] **Step 1: Remove the column from the schema**

In `prisma/schema.prisma`, in `model KebutuhanPegawai` (around line 545-559), delete this line:

```prisma
  existing         Int // selisih = kebutuhan - existing (dihitung di use-case)
```

- [ ] **Step 2: Create the migration**

Verify `DATABASE_URL` in `.env` points at your local dev database, then run:

```bash
pnpm prisma migrate dev --name drop_kebutuhan_pegawai_existing
```

Expected: Prisma generates a new folder under `prisma/migrations/` containing `ALTER TABLE "kebutuhan_pegawai" DROP COLUMN "existing";`, applies it, and regenerates `src/generated/prisma/*`.

- [ ] **Step 3: Fix seed.ts types**

In `prisma/seed.ts`, around line 90-101, change:

```ts
type KepkaAbkTahunRow = {
  tahun: number;
  kebutuhan: number;
  existing: number;
  selisih: number;
};
type KepkaAbkJabatanRow = {
  nama: string;
  sourceRows: number[];
  snapshot: { kebutuhan: number; existing: number; selisih: number };
  tahun: KepkaAbkTahunRow[];
};
```

to:

```ts
type KepkaAbkTahunRow = {
  tahun: number;
  kebutuhan: number;
};
type KepkaAbkJabatanRow = {
  nama: string;
  sourceRows: number[];
  snapshot: { kebutuhan: number };
  tahun: KepkaAbkTahunRow[];
};
```

- [ ] **Step 4: Fix seed.ts upsert call**

Around line 256-278, change:

```ts
        const kebutuhan = await prisma.kebutuhanPegawai.upsert({
          where: {
            formasiJabatanId_tahun: {
              formasiJabatanId: formasi.id,
              tahun: angka.tahun,
            },
          },
          update: {
            kebutuhan: angka.kebutuhan,
            existing: angka.existing,
          },
          create: {
            id: stableUuid(
              "kepka-182-kebutuhan",
              `${satker.kodeBps}:${angka.tahun}:${jabatan.nama}`
            ),
            formasiJabatanId: formasi.id,
            tahun: angka.tahun,
            kebutuhan: angka.kebutuhan,
            existing: angka.existing,
          },
        });
```

to:

```ts
        const kebutuhan = await prisma.kebutuhanPegawai.upsert({
          where: {
            formasiJabatanId_tahun: {
              formasiJabatanId: formasi.id,
              tahun: angka.tahun,
            },
          },
          update: {
            kebutuhan: angka.kebutuhan,
          },
          create: {
            id: stableUuid(
              "kepka-182-kebutuhan",
              `${satker.kodeBps}:${angka.tahun}:${jabatan.nama}`
            ),
            formasiJabatanId: formasi.id,
            tahun: angka.tahun,
            kebutuhan: angka.kebutuhan,
          },
        });
```

- [ ] **Step 5: Type-check**

```bash
pnpm type-check
```

Expected: fails elsewhere (every consumer of `.existing` in `src/` is now a type error) — that is expected and gets fixed task by task below. Confirm the errors are all `Property 'existing' does not exist` or similar, nothing unrelated.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/seed.ts prisma/migrations
git commit -m "feat(abk): drop KebutuhanPegawai.existing column"
```

---

## Task 2: Domain — `KebutuhanPegawai` entity, repository DTO, `SetKebutuhanTahunan` use case

**Files:**
- Modify: `src/core/entities/KebutuhanPegawai.ts`
- Modify: `src/core/repositories/IKebutuhanPegawaiRepository.ts:24-30`
- Modify: `src/core/use-cases/kebutuhan-pegawai/SetKebutuhanTahunan.ts`
- Test: none exist for this use case today (confirmed: no `tests/*.test.ts` imports `SetKebutuhanTahunan`); verified via `pnpm type-check` only.

**Interfaces:**
- Consumes: nothing new (uses Task 1's regenerated Prisma types only at the infra layer, not here).
- Produces: `KebutuhanPegawaiProps` without `existing`/`selisih`; `SetKebutuhanPegawaiDTO` without `existing`; `SetKebutuhanTahunanInput` without `existing`. Task 3 (`PrismaKebutuhanPegawaiRepository`) and Task 5 (UI form) consume these exact shapes.

- [ ] **Step 1: Rewrite the entity**

Replace `src/core/entities/KebutuhanPegawai.ts` entirely with:

```ts
/**
 * Rincian kebutuhan per jenjang jabatan — value object di dalam
 * agregat `KebutuhanPegawai`, bukan entity tersendiri.
 */
export interface KebutuhanPegawaiDetailItem {
  id: string;
  jenjangJabatanId: string;
  jumlah: number;
}

export interface KebutuhanPegawaiProps {
  id: string;
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  detail: KebutuhanPegawaiDetailItem[];
  createdAt: Date;
  updatedAt: Date;
}

export class KebutuhanPegawai {
  private constructor(private readonly props: KebutuhanPegawaiProps) {}

  static reconstitute(props: KebutuhanPegawaiProps): KebutuhanPegawai {
    return new KebutuhanPegawai(props);
  }

  get id(): string {
    return this.props.id;
  }
  get formasiJabatanId(): string {
    return this.props.formasiJabatanId;
  }
  get tahun(): number {
    return this.props.tahun;
  }
  get kebutuhan(): number {
    return this.props.kebutuhan;
  }
  get detail(): KebutuhanPegawaiDetailItem[] {
    return this.props.detail;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  toJSON(): KebutuhanPegawaiProps {
    return { ...this.props };
  }
}
```

(`KebutuhanPegawaiJSON` alias is gone — `toJSON()` now just returns `KebutuhanPegawaiProps`. Anything importing `KebutuhanPegawaiJSON` breaks visibly at type-check; there are none outside this file per a repo-wide search.)

- [ ] **Step 2: Update the repository DTO**

In `src/core/repositories/IKebutuhanPegawaiRepository.ts`, change:

```ts
export interface SetKebutuhanPegawaiDTO {
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  existing: number;
  detail: KebutuhanPegawaiDetailDTO[];
}
```

to:

```ts
export interface SetKebutuhanPegawaiDTO {
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  detail: KebutuhanPegawaiDetailDTO[];
}
```

- [ ] **Step 3: Update `SetKebutuhanTahunan`**

Replace `src/core/use-cases/kebutuhan-pegawai/SetKebutuhanTahunan.ts` entirely with:

```ts
import {
  IKebutuhanPegawaiRepository,
  KebutuhanPegawaiDetailDTO,
} from "@/core/repositories/IKebutuhanPegawaiRepository";
import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { KebutuhanPegawai } from "@/core/entities/KebutuhanPegawai";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface SetKebutuhanTahunanInput {
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  detail?: KebutuhanPegawaiDetailDTO[];
}

/**
 * Menetapkan angka Kebutuhan satu jabatan untuk satu tahun. Bersifat upsert:
 * pemanggilan ulang untuk `(formasiJabatan, tahun)` yang sama memperbarui
 * angkanya — sesuai sifat spreadsheet ABK yang direvisi berkala.
 */
export class SetKebutuhanTahunan {
  constructor(
    private readonly repo: IKebutuhanPegawaiRepository,
    private readonly formasiRepo: IFormasiJabatanRepository
  ) {}

  async execute(input: SetKebutuhanTahunanInput): Promise<Result<KebutuhanPegawai, DomainError>> {
    const formasi = await this.formasiRepo.findById(input.formasiJabatanId);
    if (!formasi) {
      return err(new NotFoundError(`Formasi jabatan dengan id "${input.formasiJabatanId}" tidak ditemukan`
      ));
    }

    const detail = input.detail ?? [];
    const jenjangUnik = new Set(detail.map((d) => d.jenjangJabatanId));
    if (jenjangUnik.size !== detail.length) {
      return err(new ConflictError("Rincian kebutuhan memuat jenjang jabatan ganda"));
    }

    return ok(await this.repo.upsert({
      formasiJabatanId: input.formasiJabatanId,
      tahun: input.tahun,
      kebutuhan: input.kebutuhan,
      detail,
    }));
  }
}
```

- [ ] **Step 4: Type-check**

```bash
pnpm type-check
```

Expected: errors in this file's dependents shrink (repository/infra layers still fail — that's Task 3).

- [ ] **Step 5: Commit**

```bash
git add src/core/entities/KebutuhanPegawai.ts src/core/repositories/IKebutuhanPegawaiRepository.ts src/core/use-cases/kebutuhan-pegawai/SetKebutuhanTahunan.ts
git commit -m "feat(abk): drop existing from KebutuhanPegawai entity and use case"
```

---

## Task 3: `PrismaKebutuhanPegawaiRepository`

**Files:**
- Modify: `src/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository.ts`
- Test: none exist for this repository today (confirmed via search); verified via `pnpm type-check`.

**Interfaces:**
- Consumes: `SetKebutuhanPegawaiDTO` (Task 2, no `existing`), `KebutuhanPegawai.reconstitute` (Task 2, no `existing` prop).
- Produces: nothing new consumed by later tasks — this is a leaf adapter.

- [ ] **Step 1: Update `mapToEntity`**

In `src/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository.ts`, change:

```ts
function mapToEntity(raw: KebutuhanRow): KebutuhanPegawai {
  return KebutuhanPegawai.reconstitute({
    id: raw.id,
    formasiJabatanId: raw.formasiJabatanId,
    tahun: raw.tahun,
    kebutuhan: raw.kebutuhan,
    existing: raw.existing,
    detail: raw.detail.map((d) => ({
      id: d.id,
      jenjangJabatanId: d.jenjangJabatanId,
      jumlah: d.jumlah,
    })),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}
```

to:

```ts
function mapToEntity(raw: KebutuhanRow): KebutuhanPegawai {
  return KebutuhanPegawai.reconstitute({
    id: raw.id,
    formasiJabatanId: raw.formasiJabatanId,
    tahun: raw.tahun,
    kebutuhan: raw.kebutuhan,
    detail: raw.detail.map((d) => ({
      id: d.id,
      jenjangJabatanId: d.jenjangJabatanId,
      jumlah: d.jumlah,
    })),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}
```

- [ ] **Step 2: Update `upsert`**

Change:

```ts
      const induk = await tx.kebutuhanPegawai.upsert({
        where: {
          formasiJabatanId_tahun: {
            formasiJabatanId: dto.formasiJabatanId,
            tahun: dto.tahun,
          },
        },
        create: {
          id: randomUUID(),
          formasiJabatanId: dto.formasiJabatanId,
          tahun: dto.tahun,
          kebutuhan: dto.kebutuhan,
          existing: dto.existing,
        },
        update: { kebutuhan: dto.kebutuhan, existing: dto.existing },
      });
```

to:

```ts
      const induk = await tx.kebutuhanPegawai.upsert({
        where: {
          formasiJabatanId_tahun: {
            formasiJabatanId: dto.formasiJabatanId,
            tahun: dto.tahun,
          },
        },
        create: {
          id: randomUUID(),
          formasiJabatanId: dto.formasiJabatanId,
          tahun: dto.tahun,
          kebutuhan: dto.kebutuhan,
        },
        update: { kebutuhan: dto.kebutuhan },
      });
```

- [ ] **Step 3: Type-check**

```bash
pnpm type-check
```

- [ ] **Step 4: Commit**

```bash
git add src/infrastructure/database/repositories/PrismaKebutuhanPegawaiRepository.ts
git commit -m "feat(abk): drop existing from PrismaKebutuhanPegawaiRepository"
```

---

## Task 4: Zod validation + route JSDoc

**Files:**
- Modify: `src/shared/validations/kebutuhan-pegawai.validation.ts:3-17`
- Modify: `src/app/api/v1/kebutuhan-pegawai/route.ts:42-45`
- Test: none exist for this route today (confirmed via search); verified via `pnpm type-check`.

**Interfaces:**
- Consumes: nothing new.
- Produces: `SetKebutuhanPegawaiInput` (Zod-inferred type) without `existing` — Task 5's form resolves against this type.

- [ ] **Step 1: Update the schema**

In `src/shared/validations/kebutuhan-pegawai.validation.ts`, change:

```ts
export const setKebutuhanPegawaiSchema = z.object({
  formasiJabatanId: z.string().uuid(),
  tahun: z.coerce.number().int().min(2000).max(2100),
  kebutuhan: z.coerce.number().int().min(0),
  existing: z.coerce.number().int().min(0),
  detail: z
```

to:

```ts
export const setKebutuhanPegawaiSchema = z.object({
  formasiJabatanId: z.string().uuid(),
  tahun: z.coerce.number().int().min(2000).max(2100),
  kebutuhan: z.coerce.number().int().min(0),
  detail: z
```

- [ ] **Step 2: Update route JSDoc**

In `src/app/api/v1/kebutuhan-pegawai/route.ts`, change the comment above `POST`:

```ts
/**
 * POST — Upsert: menetapkan Kebutuhan/Existing satu jabatan untuk satu tahun.
 * Memanggil ulang dengan `(formasiJabatanId, tahun)` yang sama menimpa angkanya.
 */
```

to:

```ts
/**
 * POST — Upsert: menetapkan Kebutuhan satu jabatan untuk satu tahun. Memanggil
 * ulang dengan `(formasiJabatanId, tahun)` yang sama menimpa angkanya.
 */
```

- [ ] **Step 3: Type-check**

```bash
pnpm type-check
```

- [ ] **Step 4: Commit**

```bash
git add src/shared/validations/kebutuhan-pegawai.validation.ts src/app/api/v1/kebutuhan-pegawai/route.ts
git commit -m "feat(abk): drop existing from kebutuhan-pegawai validation and route docs"
```

---

## Task 5: UI — `kebutuhan-form.tsx` + `kebutuhan/page.tsx`

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/kebutuhan-form.tsx`
- Modify: `src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/page.tsx:64-68`
- Test: none exist for this form today (confirmed via search); verified via `pnpm type-check` + manual check (`pnpm dev`, open `/perencanaan/formasi/{id}/kebutuhan`, submit, confirm only Tahun/Kebutuhan fields show and save works).

**Interfaces:**
- Consumes: `setKebutuhanPegawaiSchema` (Task 4, no `existing`).
- Produces: nothing consumed by later tasks (leaf UI).

- [ ] **Step 1: Update the `defaults` prop type and default values**

In `kebutuhan-form.tsx`, change:

```ts
  defaults: {
    tahun: number;
    kebutuhan: number;
    existing: number;
    detail: { jenjangJabatanId: string; jumlah: number }[];
  };
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(setKebutuhanPegawaiSchema),
    defaultValues: {
      formasiJabatanId: formasiId,
      tahun: defaults.tahun,
      kebutuhan: defaults.kebutuhan,
      existing: defaults.existing,
      detail: defaults.detail,
    },
  });
```

to:

```ts
  defaults: {
    tahun: number;
    kebutuhan: number;
    detail: { jenjangJabatanId: string; jumlah: number }[];
  };
}) {
  const router = useRouter();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(setKebutuhanPegawaiSchema),
    defaultValues: {
      formasiJabatanId: formasiId,
      tahun: defaults.tahun,
      kebutuhan: defaults.kebutuhan,
      detail: defaults.detail,
    },
  });
```

- [ ] **Step 2: Drop the Existing field, fix the grid**

Change:

```tsx
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <FormField label="Tahun" error={errors.tahun?.message} required>
          <NumberInput
            {...register("tahun", { valueAsNumber: true })}
            min={2000}
            max={2100}
          />
        </FormField>
        <FormField
          label="Kebutuhan"
          error={errors.kebutuhan?.message}
          required
        >
          <NumberInput
            {...register("kebutuhan", { valueAsNumber: true })}
            min={0}
          />
        </FormField>
        <FormField
          label="Existing"
          error={errors.existing?.message}
          required
          hint="Jumlah pegawai yang saat ini menempati formasi."
        >
          <NumberInput
            {...register("existing", { valueAsNumber: true })}
            min={0}
          />
        </FormField>
      </div>
```

to:

```tsx
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField label="Tahun" error={errors.tahun?.message} required>
          <NumberInput
            {...register("tahun", { valueAsNumber: true })}
            min={2000}
            max={2100}
          />
        </FormField>
        <FormField
          label="Kebutuhan"
          error={errors.kebutuhan?.message}
          required
        >
          <NumberInput
            {...register("kebutuhan", { valueAsNumber: true })}
            min={0}
          />
        </FormField>
      </div>
```

- [ ] **Step 3: Fix the page that supplies defaults**

In `src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/page.tsx`, around line 64-68, change:

```ts
              tahun: existing?.tahun ?? tahunDefault,
              kebutuhan: existing?.kebutuhan ?? 0,
              existing: existing?.existing ?? 0,
              detail:
                existing?.detail.map((d) => ({
```

to:

```ts
              tahun: existing?.tahun ?? tahunDefault,
              kebutuhan: existing?.kebutuhan ?? 0,
              detail:
                existing?.detail.map((d) => ({
```

(The local variable is named `existing` too — that's `await prisma.kebutuhanPegawai.findUnique(...)`, unrelated to the field being removed; leave the variable name and its other usages alone, only drop the `existing: existing?.existing ?? 0,` line.)

- [ ] **Step 4: Type-check**

```bash
pnpm type-check
```

- [ ] **Step 5: Manual check**

```bash
pnpm dev
```

Open `/perencanaan/formasi/{any-formasi-id}/kebutuhan`, confirm the form shows only Tahun and Kebutuhan (plus Rincian per Jenjang), submit, confirm it redirects back to the formasi detail page without error.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/kebutuhan-form.tsx" "src/app/(dashboard)/perencanaan/formasi/[id]/kebutuhan/page.tsx"
git commit -m "feat(abk): drop existing input from kebutuhan form"
```

---

## Task 6: Delete `ValidasiExisting` + composition wiring + `rekap-abk` route

**Files:**
- Delete: `src/core/use-cases/abk/ValidasiExisting.ts`
- Modify: `src/application/composition/abk.ts:8,31-33`
- Modify: `src/app/api/v1/dashboard/rekap-abk/route.ts`
- Test: none exist for `ValidasiExisting` or this route today (confirmed via `grep -rl "ValidasiExisting" tests` — no hits, and no route test file for `dashboard/rekap-abk`). Verified via `pnpm type-check` + manual smoke check.

**Interfaces:**
- Consumes: nothing.
- Produces: `resolveValidasiExistingUseCase` no longer exists — Task 7-11 (Ringkasan page + `abk-presenters.ts`) must not reference it (they don't after this task; this task removes the only two callers).

- [ ] **Step 1: Delete the use case**

```bash
rm src/core/use-cases/abk/ValidasiExisting.ts
```

- [ ] **Step 2: Remove composition wiring**

In `src/application/composition/abk.ts`, delete the import line:

```ts
import { ValidasiExisting } from "@/core/use-cases/abk/ValidasiExisting";
```

and delete the function:

```ts
export function resolveValidasiExistingUseCase() {
  return new ValidasiExisting(prisma);
}
```

- [ ] **Step 3: Simplify the rekap-abk route**

Replace `src/app/api/v1/dashboard/rekap-abk/route.ts` entirely with:

```ts
/**
 * Modul: API: /api/v1/dashboard/rekap-abk
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest } from "next/server";
import { requireRole } from "@/shared/lib/authz";
import { resolveRekapSelisihUseCase } from "@/application/composition/abk";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { rekapAbkSchema } from "@/shared/validations/kebutuhan-pegawai.validation";
import { AppRole } from "@/generated/prisma/client";

/** GET — Rekap selisih ABK untuk satu tahun. */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
    await requireRole([AppRole.SUPER_ADMIN, AppRole.ADMIN]);

    const { searchParams } = req.nextUrl;
    const parsed = rekapAbkSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const rekap = unwrap(
      await resolveRekapSelisihUseCase().execute(parsed.data)
    );

    return ok({ rekap });
  });
}
```

- [ ] **Step 4: Type-check**

```bash
pnpm type-check
```

Expected: `RekapSelisih` fields (`existing`, `selisihManual`) still exist at this point (Task 7 removes them) — no new errors from this task beyond ones already present before Task 1.

- [ ] **Step 5: Commit**

```bash
git add -A -- src/core/use-cases/abk/ValidasiExisting.ts src/application/composition/abk.ts src/app/api/v1/dashboard/rekap-abk/route.ts
git commit -m "feat(abk): delete ValidasiExisting use case and its wiring"
```

---

## Task 7: `RekapSelisih` — drop `existing`/`selisihManual`

**Files:**
- Modify: `src/core/use-cases/abk/RekapSelisih.ts`
- Modify: `tests/abk-integration.test.ts:101-113,186,188,190,203,278,292`

**Interfaces:**
- Consumes: nothing new.
- Produces: `RekapSelisihBaris`/`RekapSelisihTotal` without `existing`/`selisihManual` — Task 10 (`page.tsx` Ringkasan) and Task 9 (`abk-presenters.ts`) already only use `existingAktual`/`selisihAktual`/`selisihRiil`, so they need no further change from this task.

- [ ] **Step 1: Adjust the existing integration test first (TDD: make the test express the new contract, watch it fail against old code — here it already fails to compile because of Task 1, which is the expected "red")**

In `tests/abk-integration.test.ts`, rename the test at line 101 from `"returns manual and actual fields in ABK recap"` to `"computes actual headcount fields in ABK recap"`, and change its fixture (line ~108) and assertions (lines 186-192):

Fixture — change:
```ts
            {
              tahun: 2026,
              kebutuhan: 4,
              existing: 1,
              formasiJabatan: {
```
to:
```ts
            {
              tahun: 2026,
              kebutuhan: 4,
              formasiJabatan: {
```

Assertions — change:
```ts
    assert.equal(result.baris[0].existing, 1);
    assert.equal(result.baris[0].existingAktual, 2);
    assert.equal(result.baris[0].selisihManual, 3);
    assert.equal(result.baris[0].selisihAktual, 2);
    assert.equal(result.total.existing, 1);
    assert.equal(result.total.existingAktual, 2);
    assert.equal(result.total.selisihAktual, 2);
```
to:
```ts
    assert.equal(result.baris[0].existingAktual, 2);
    assert.equal(result.baris[0].selisihAktual, 2);
    assert.equal(result.total.existingAktual, 2);
    assert.equal(result.total.selisihAktual, 2);
```

Also remove the now-unused `existing: 1,` fixture lines at (original) lines 203, 278, 292 in this file — each is a standalone line inside a `kebutuhanPegawai.findMany` mock return object for a different test case; delete each line, leave everything else in those objects untouched.

- [ ] **Step 2: Run the test to confirm it fails**

```bash
pnpm vitest run tests/abk-integration.test.ts
```

Expected: FAIL — `RekapSelisih` still selects/returns `existing`, but the fixture no longer sends it (the mock's `findMany` now returns objects without `existing`, so `row.existing` is `undefined` inside the use case, corrupting the sums) — or a TypeScript error if `noImplicitAny`/strict catches the shape mismatch first. Either failure mode confirms the test is now pinned to the new contract.

- [ ] **Step 3: Update `RekapSelisih.ts`**

Change the interfaces (around line 20-44):

```ts
export interface RekapSelisihBaris {
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  tahun: number;
  kebutuhan: number;
  existing: number;
  existingAktual: number;
  /** kebutuhan − existingAktual; positif = kekurangan, negatif = kelebihan. */
  selisihAktual: number;
  /** kebutuhan − existing manual. */
  selisihManual: number;
  /** Alias kompatibilitas untuk selisihAktual. */
  selisih: number;
  ...
}

export interface RekapSelisihTotal {
  kebutuhan: number;
  existing: number;
  existingAktual: number;
  selisihAktual: number;
  selisihManual: number;
  selisih: number;
  ...
}
```

to (drop `existing` and `selisihManual` from both, keep everything else — including `selisih` as the alias for `selisihAktual`):

```ts
export interface RekapSelisihBaris {
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  tahun: number;
  kebutuhan: number;
  existingAktual: number;
  /** kebutuhan − existingAktual; positif = kekurangan, negatif = kelebihan. */
  selisihAktual: number;
  /** Alias kompatibilitas untuk selisihAktual. */
  selisih: number;
  ...
}

export interface RekapSelisihTotal {
  kebutuhan: number;
  existingAktual: number;
  selisihAktual: number;
  selisih: number;
  ...
}
```

(`...` marks the other fields — `jumlahJabatan`, `pegawaiAktif`, `pegawaiTersedia`, `terpetakanFormasi`, `belumTerpetakan`, `konflik`, `tugasBelajar`, `statusTidakLengkap`, `selisihRiil`, and on `Total` also `kekuranganBruto`/`kelebihanBruto` — none of them change, keep them exactly as they are today.)

Update the class JSDoc (around line 79-85), change:

```ts
/**
 * Agregasi gap ABK (Kebutuhan vs Existing Aktual) per satker × tahun.
 *
 * Sumber data adalah baris `kebutuhan_pegawai` (format panjang — satu baris per
 * jabatan per tahun). `existing` tetap angka manual dari spreadsheet, sedangkan
 * `existingAktual` dihitung dari penugasan pegawai aktif pada tahun terkait.
 */
```

to:

```ts
/**
 * Agregasi gap ABK (Kebutuhan vs Existing Aktual) per satker × tahun.
 *
 * Sumber data adalah baris `kebutuhan_pegawai` (format panjang — satu baris per
 * jabatan per tahun). `existingAktual` dihitung dari penugasan pegawai aktif
 * pada tahun terkait — satu-satunya sumber "berapa terisi".
 */
```

Update the query (around line 94-122): remove `existing: true,` from the `select` block:

```ts
      select: {
        tahun: true,
        kebutuhan: true,
        existing: true,
        formasiJabatan: {
```
to:
```ts
      select: {
        tahun: true,
        kebutuhan: true,
        formasiJabatan: {
```

Update the row-accumulator object literal (around line 232-267): remove `existing: 0,` and `selisihManual: 0,`:
```ts
          kebutuhan: 0,
          existing: 0,
          existingAktual: 0,
          selisihAktual: 0,
          selisihManual: 0,
          selisih: 0,
```
to:
```ts
          kebutuhan: 0,
          existingAktual: 0,
          selisihAktual: 0,
          selisih: 0,
```

Update the accumulation logic (around line 269-278): remove the two lines that touch `existing`/`selisihManual`:
```ts
      baris.kebutuhan += row.kebutuhan;
      baris.existing += row.existing;
      baris.existingAktual += existingAktual;
      baris.selisihAktual = baris.kebutuhan - baris.existingAktual;
      baris.selisihManual = baris.kebutuhan - baris.existing;
      baris.selisih = baris.selisihAktual;
```
to:
```ts
      baris.kebutuhan += row.kebutuhan;
      baris.existingAktual += existingAktual;
      baris.selisihAktual = baris.kebutuhan - baris.existingAktual;
      baris.selisih = baris.selisihAktual;
```

Update the total reducer (around line 302-339): remove `existing`/`selisihManual` from both the accumulator function and its initial value, same pattern as above (`acc.existing + b.existing` and `acc.selisihManual + b.selisihManual` lines deleted; `existing: 0,`/`selisihManual: 0,` deleted from the initial object).

- [ ] **Step 4: Run the test to confirm it passes**

```bash
pnpm vitest run tests/abk-integration.test.ts
```

Expected: PASS.

- [ ] **Step 5: Full type-check**

```bash
pnpm type-check
```

- [ ] **Step 6: Commit**

```bash
git add src/core/use-cases/abk/RekapSelisih.ts tests/abk-integration.test.ts
git commit -m "feat(abk): drop existing/selisihManual from RekapSelisih"
```

---

## Task 8: `abk-presenters.ts` — drop `kelompokkanValidasiPerSatker`/`JabatanBermasalah`

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/abk-presenters.ts:151-227`
- Modify: `tests/abk-presenters.test.ts:1-10,155-221`

**Interfaces:**
- Consumes: nothing new.
- Produces: `abk-presenters.ts` no longer exports `JabatanBermasalah`, `SatkerKonsolidasi.jabatanBermasalah`, or `kelompokkanValidasiPerSatker`. `SatkerKonsolidasi` keeps `satkerId`, `satkerNama`, `satkerKode`, `kebutuhan`, `pegawaiTersedia`, `terpetakanFormasi`, `selisihRiil`. Task 9 (`tabel-konsolidasi-satker.tsx`) and Task 10 (Ringkasan `page.tsx`) consume this trimmed `SatkerKonsolidasi` shape.

- [ ] **Step 1: Remove the test block first**

In `tests/abk-presenters.test.ts`, delete the entire `describe("kelompokkanValidasiPerSatker", ...)` block (lines 155-221 per current file), and remove `kelompokkanValidasiPerSatker` from the import list at the top of the file (line 5).

- [ ] **Step 2: Run to confirm it fails**

```bash
pnpm vitest run tests/abk-presenters.test.ts
```

Expected: FAIL — the file still imports `kelompokkanValidasiPerSatker` name from a module that still exports it, so this alone won't fail yet; the real "red" here is Step 4's `pnpm type-check`, since removing the import without removing the export is harmless. Run `pnpm type-check` now instead and confirm it's still green (no error) — this is the checkpoint that step 3 will change.

- [ ] **Step 3: Update `abk-presenters.ts`**

Delete these three declarations entirely from `src/app/(dashboard)/perencanaan/abk-presenters.ts`:

```ts
/** Satu jabatan yang angka existing manual-nya belum cocok dengan penugasan aktual. */
export interface JabatanBermasalah {
  formasiJabatanId: string;
  namaJabatan: string;
  existingTercatat: number;
  penugasanAktif: number;
  /** existingTercatat − penugasanAktif; selalu bukan nol. */
  selisih: number;
}
```

and remove the `jabatanBermasalah: JabatanBermasalah[];` line from `SatkerKonsolidasi`:

```ts
/** Satu satker: agregat gap dari RekapSelisih + jabatan yang perlu validasi. */
export interface SatkerKonsolidasi {
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  kebutuhan: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  selisihRiil: number;
  jabatanBermasalah: JabatanBermasalah[];
}
```
becomes:
```ts
/** Satu satker: agregat gap dari RekapSelisih. */
export interface SatkerKonsolidasi {
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  kebutuhan: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  selisihRiil: number;
}
```

and delete the whole function:

```ts
/**
 * Gabungkan agregat per-satker (`RekapSelisih.baris`) dengan daftar jabatan yang
 * existing manual-nya tidak cocok dengan penugasan aktual
 * (`ValidasiExisting.ketidaksesuaian`), dikelompokkan per satker. Satker
 * diurutkan `selisihRiil` terbesar dulu; jabatan di dalamnya `|selisih|` terbesar
 * dulu. Satker tanpa ketidaksesuaian tetap muncul dengan `jabatanBermasalah: []`.
 * Baris ketidaksesuaian yang satker-nya tidak ada di `baris` diabaikan.
 */
export function kelompokkanValidasiPerSatker(
  baris: ReadonlyArray<{
    satkerId: string;
    satkerNama: string;
    satkerKode: string | null;
    kebutuhan: number;
    pegawaiTersedia: number;
    terpetakanFormasi: number;
    selisihRiil: number;
  }>,
  ketidaksesuaian: ReadonlyArray<{
    formasiJabatanId: string;
    satkerId: string;
    namaJabatan: string;
    existingTercatat: number;
    penugasanAktif: number;
    selisih: number;
  }>,
): SatkerKonsolidasi[] {
  const perSatker = new Map<string, JabatanBermasalah[]>();
  for (const k of ketidaksesuaian) {
    const list = perSatker.get(k.satkerId) ?? [];
    list.push({
      formasiJabatanId: k.formasiJabatanId,
      namaJabatan: k.namaJabatan,
      existingTercatat: k.existingTercatat,
      penugasanAktif: k.penugasanAktif,
      selisih: k.selisih,
    });
    perSatker.set(k.satkerId, list);
  }

  return [...baris]
    .sort((a, b) => b.selisihRiil - a.selisihRiil)
    .map((b) => ({
      satkerId: b.satkerId,
      satkerNama: b.satkerNama,
      satkerKode: b.satkerKode,
      kebutuhan: b.kebutuhan,
      pegawaiTersedia: b.pegawaiTersedia,
      terpetakanFormasi: b.terpetakanFormasi,
      selisihRiil: b.selisihRiil,
      jabatanBermasalah: (perSatker.get(b.satkerId) ?? []).sort(
        (x, y) => Math.abs(y.selisih) - Math.abs(x.selisih),
      ),
    }));
}
```

Replace it with a small pure sort/map helper that later tasks need — `SatkerKonsolidasi` still has to be built from `RekapSelisihBaris[]` somewhere. Add this in its place:

```ts
/** Urutkan baris rekap per satker, gap terbesar dulu — bentuk siap-tampil untuk TabelKonsolidasiSatker. */
export function ringkasKonsolidasiSatker(
  baris: ReadonlyArray<{
    satkerId: string;
    satkerNama: string;
    satkerKode: string | null;
    kebutuhan: number;
    pegawaiTersedia: number;
    terpetakanFormasi: number;
    selisihRiil: number;
  }>,
): SatkerKonsolidasi[] {
  return [...baris]
    .sort((a, b) => b.selisihRiil - a.selisihRiil)
    .map((b) => ({
      satkerId: b.satkerId,
      satkerNama: b.satkerNama,
      satkerKode: b.satkerKode,
      kebutuhan: b.kebutuhan,
      pegawaiTersedia: b.pegawaiTersedia,
      terpetakanFormasi: b.terpetakanFormasi,
      selisihRiil: b.selisihRiil,
    }));
}
```

- [ ] **Step 4: Run tests and type-check**

```bash
pnpm vitest run tests/abk-presenters.test.ts
pnpm type-check
```

Expected: test PASS; type-check still has errors in `tabel-konsolidasi-satker.tsx`/`page.tsx` (Tasks 9-10 fix those).

- [ ] **Step 5: Commit**

```bash
git add src/app/'(dashboard)'/perencanaan/abk-presenters.ts tests/abk-presenters.test.ts
git commit -m "feat(abk): replace kelompokkanValidasiPerSatker with ringkasKonsolidasiSatker"
```

---

## Task 9: `tabel-konsolidasi-satker.tsx` — flat satker list

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/tabel-konsolidasi-satker.tsx`
- Test: none exist for this component today (confirmed via search); verified via `pnpm type-check` + manual check.

**Interfaces:**
- Consumes: `SatkerKonsolidasi` (Task 8, no `jabatanBermasalah`).
- Produces: `TabelKonsolidasiSatker` component with the same `{ rows, tahun }` props signature — Task 10 (Ringkasan `page.tsx`) calls it unchanged.

- [ ] **Step 1: Replace the file**

Replace `src/app/(dashboard)/perencanaan/tabel-konsolidasi-satker.tsx` entirely with:

```tsx
"use client";

import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from "@bpsprovkaltara/design-system";
import { DataTableCard } from "@/components/ui/data-table-card";
import { RowDetailLink } from "@/components/ui/row-detail-link";
import { SelisihBadge } from "@/components/ui/selisih-badge";
import type { SatkerKonsolidasi } from "./abk-presenters";

/**
 * Tabel konsolidasi Satker & Jabatan: satu baris per satuan kerja dengan
 * agregat gap. Breakdown per jabatan (kebutuhan, terisi, gap) ada di Peta
 * Jabatan — halaman ini cuma agregat + tautan drill.
 *
 * Ringkasan se-provinsi hidup di `InsightBand` di atas kartu ini (standar
 * lintas modul) — lihat `page.tsx`. Kartu ini sengaja tanpa
 * `title`/`description`/`action`: breakdown ada di baris-barisnya sendiri.
 */
export function TabelKonsolidasiSatker({
  rows,
  tahun,
}: {
  rows: SatkerKonsolidasi[];
  tahun: number | null;
}) {
  const suffixTahun = tahun == null ? "" : `&tahun=${tahun}`;
  const drillSatker = (satkerId: string) =>
    `/perencanaan/peta-jabatan?satkerId=${satkerId}${suffixTahun}`;

  return (
    <DataTableCard>
      <Table className="table-polished">
        <TableHeader>
          <TableRow>
            <TableHead>Satuan Kerja</TableHead>
            <TableHead className="w-24 text-right">Kebutuhan</TableHead>
            <TableHead className="w-24 text-right">Tersedia</TableHead>
            <TableHead className="w-24 text-right">Terpetakan</TableHead>
            <TableHead className="w-24 text-center">Selisih</TableHead>
            <TableHead className="w-10">
              <span className="sr-only">Aksi</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableEmpty
              colSpan={6}
              title="Belum ada data ABK"
              description="Tetapkan angka kebutuhan tahunan lewat Peta Jabatan untuk mulai menganalisis beban kerja."
            />
          )}
          {rows.map((row) => (
            <TableRow key={row.satkerId}>
              <TableCell>
                <span className="font-medium text-foreground">
                  {row.satkerNama}
                </span>
                {row.satkerKode && (
                  <span className="block text-xs text-content-tertiary">
                    {row.satkerKode}
                  </span>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums text-content-secondary">
                {row.kebutuhan}
              </TableCell>
              <TableCell className="text-right tabular-nums text-content-secondary">
                {row.pegawaiTersedia}
              </TableCell>
              <TableCell className="text-right tabular-nums text-content-secondary">
                {row.terpetakanFormasi}
              </TableCell>
              <TableCell className="text-center">
                <SelisihBadge selisih={row.selisihRiil} />
              </TableCell>
              <TableCell>
                <RowDetailLink
                  href={drillSatker(row.satkerId)}
                  label={`Buka Peta Jabatan ${row.satkerNama}`}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataTableCard>
  );
}
```

(This drops `useState`, `Fragment`, `ChevronRight`, `ArrowUpRight`, `Button`, `StatusBadge`, `cn` — none are used any more once the expand/badge UI is gone. `Link` is also unused now that `drillJabatan` is gone; not imported above.)

- [ ] **Step 2: Type-check**

```bash
pnpm type-check
```

- [ ] **Step 3: Commit**

```bash
git add "src/app/(dashboard)/perencanaan/tabel-konsolidasi-satker.tsx"
git commit -m "feat(abk): flatten TabelKonsolidasiSatker, drop validasi expand rows"
```

---

## Task 10: Ringkasan `page.tsx` — drop validasi wiring

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/page.tsx`
- Test: none exist for this page today (confirmed via search); verified via `pnpm type-check` + manual check.

**Interfaces:**
- Consumes: `resolveRekapSelisihUseCase` (unchanged), `ringkasKonsolidasiSatker` (Task 8), `TabelKonsolidasiSatker` (Task 9).
- Produces: nothing consumed by later tasks (leaf page).

- [ ] **Step 1: Read the current file first**

This file has been edited by other in-flight work this session (breadcrumb/`InsightBand`) — read it fresh before editing rather than assuming the version quoted in the spec is exact:

```bash
sed -n '1,200p' "src/app/(dashboard)/perencanaan/page.tsx"
```

- [ ] **Step 2: Remove the validasi use case call**

Find and delete the import of `resolveValidasiExistingUseCase` (it no longer exists after Task 6 — this will already be a type error) and the block that calls it, e.g.:

```ts
  const validasi = unwrap(
    await resolveValidasiExistingUseCase().execute(
      rekap.tahunDipilih ?? undefined,
    ),
  );
```

Delete this block entirely. Any other use of `validasi` later in the file (it fed `kelompokkanValidasiPerSatker`) goes too.

- [ ] **Step 3: Swap the satker builder**

Change the import:

```ts
import {
  hitungRantaiRekonsiliasi,
  kelompokkanValidasiPerSatker,
  ringkasKomposisiFormasi,
} from "./abk-presenters";
```

to:

```ts
import {
  hitungRantaiRekonsiliasi,
  ringkasKonsolidasiSatker,
  ringkasKomposisiFormasi,
} from "./abk-presenters";
```

(keep `ringkasHeadlineAbk` in this import list too if the version you read still uses it — do not remove imports this plan didn't ask you to touch.)

Change the call:

```ts
  const konsolidasi = kelompokkanValidasiPerSatker(
    rekap.baris,
    validasi.ketidaksesuaian,
  );
```

to:

```ts
  const konsolidasi = ringkasKonsolidasiSatker(rekap.baris);
```

- [ ] **Step 4: Type-check**

```bash
pnpm type-check
```

Expected: PASS — this is the last consumer of the code Tasks 6-9 removed/renamed.

- [ ] **Step 5: Manual check**

```bash
pnpm dev
```

Open `/perencanaan`, confirm: no console errors, the InsightBand renders, `TabelKonsolidasiSatker` shows a flat satker list with no chevron/expand affordance and no "N perlu validasi" badge.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(dashboard)/perencanaan/page.tsx"
git commit -m "feat(abk): drop ValidasiExisting wiring from Ringkasan page"
```

---

## Task 11: `PetaJabatan.ts` + `IPetaJabatanRepository` + `PrismaPetaJabatanRepository` — drop `existingManual`/`gapManual`/`existing`

**Files:**
- Modify: `src/core/use-cases/abk/PetaJabatan.ts:77-97,410-424`
- Modify: `src/core/repositories/IPetaJabatanRepository.ts`
- Modify: `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts:52,203,274,313`
- Modify: `tests/peta-jabatan.test.ts:247-262`
- Modify: `tests/kesehatan-data-pegawai.test.ts:46,48`
- Modify: `tests/pohon-unit-kerja.test.ts:59,61`

**Interfaces:**
- Consumes: nothing new.
- Produces: `PetaFormasi` without `existingManual`/`gapManual` (keeps `existingAktual`/`gapAktual`); `PetaJabatanFormasiSnapshot` without `existing`. Task 12 (`peta-jabatan-view.tsx`) and Task 14 (`ProyeksiPerencanaan.ts`) consume these trimmed shapes.

- [ ] **Step 1: Adjust the failing tests first**

In `tests/peta-jabatan.test.ts`, in the test `"calculates actual headcount from valid mapped employees, not cross-satker assignments"` (around line 247-262), change:

```ts
    assert.equal(formasi?.kebutuhan, 2);
    assert.equal(formasi?.existingManual, 2);
    assert.equal(formasi?.existingAktual, 1);
    assert.equal(formasi?.gapAktual, -1);
    assert.equal(formasi?.gapManual, 0);
```
to:
```ts
    assert.equal(formasi?.kebutuhan, 2);
    assert.equal(formasi?.existingAktual, 1);
    assert.equal(formasi?.gapAktual, -1);
```

In `tests/kesehatan-data-pegawai.test.ts`, around lines 46-48, delete the `existingManual: 1,` and `gapManual: 0,` lines from the `PetaFormasi`-shaped fixture object (leave every other field in that fixture untouched).

In `tests/pohon-unit-kerja.test.ts`, around lines 59-61, delete these two lines from a `PetaFormasi`-shaped fixture:
```ts
    existingManual: isi.length,
    gapManual: isi.length - kebutuhan,
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm vitest run tests/peta-jabatan.test.ts tests/kesehatan-data-pegawai.test.ts tests/pohon-unit-kerja.test.ts
```

Expected: FAIL (TypeScript errors — the fixtures the tests build no longer match `PetaFormasi`'s current shape, which still requires `existingManual`/`gapManual` before Step 3).

- [ ] **Step 3: Update `PetaJabatan.ts`**

Change `PetaFormasi` (around line 77-97):

```ts
export interface PetaFormasi {
  id: string;
  jabatanId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  jenjangJabatan: string | null;
  kebutuhan: number;
  adaKebutuhanTahunIni: boolean;
  existingManual: number;
  existingAktual: number;
  gapManual: number;
  gapAktual: number;
  pegawai: PetaPegawai[];
}
```

to (drop `existingManual`/`gapManual`):

```ts
export interface PetaFormasi {
  id: string;
  jabatanId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  jenjangJabatan: string | null;
  kebutuhan: number;
  adaKebutuhanTahunIni: boolean;
  existingAktual: number;
  gapAktual: number;
  pegawai: PetaPegawai[];
}
```

Change the construction (around line 410-424):

```ts
        return {
          id: row.id,
          jabatanId: row.jabatanId,
          namaJabatan: row.namaJabatan,
          jenisJabatan: row.jenisJabatan,
          jenjangJabatanId: row.jenjangJabatanId,
          jenjangJabatan: row.jenjangJabatan,
          kebutuhan: row.kebutuhan,
          adaKebutuhanTahunIni: row.adaKebutuhanTahunIni,
          existingManual: row.existing,
          existingAktual: mapped.length,
          gapManual: row.existing - row.kebutuhan,
          gapAktual: mapped.length - row.kebutuhan,
          pegawai: mapped,
        };
```

to:

```ts
        return {
          id: row.id,
          jabatanId: row.jabatanId,
          namaJabatan: row.namaJabatan,
          jenisJabatan: row.jenisJabatan,
          jenjangJabatanId: row.jenjangJabatanId,
          jenjangJabatan: row.jenjangJabatan,
          kebutuhan: row.kebutuhan,
          adaKebutuhanTahunIni: row.adaKebutuhanTahunIni,
          existingAktual: mapped.length,
          gapAktual: mapped.length - row.kebutuhan,
          pegawai: mapped,
        };
```

- [ ] **Step 4: Update `IPetaJabatanRepository.ts`**

Remove `existing: number;` from `PetaJabatanFormasiSnapshot`:

```ts
export interface PetaJabatanFormasiSnapshot {
  id: string;
  satkerId: string;
  jabatanId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  jenjangJabatan: string | null;
  kebutuhan: number;
  existing: number;
  penugasan: PetaJabatanPenugasanSnapshot[];
  adaKebutuhanTahunIni: boolean;
}
```
to:
```ts
export interface PetaJabatanFormasiSnapshot {
  id: string;
  satkerId: string;
  jabatanId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  jenjangJabatan: string | null;
  kebutuhan: number;
  penugasan: PetaJabatanPenugasanSnapshot[];
  adaKebutuhanTahunIni: boolean;
}
```

Update `PetaJabatanBaseline`'s `Omit`:
```ts
  formasi: Array<
    Omit<
      PetaJabatanFormasiSnapshot,
      "kebutuhan" | "existing" | "adaKebutuhanTahunIni"
    >
  >;
```
to:
```ts
  formasi: Array<
    Omit<PetaJabatanFormasiSnapshot, "kebutuhan" | "adaKebutuhanTahunIni">
  >;
```

Update `KebutuhanPegawaiSnapshot.byFormasiId`'s value type:
```ts
export interface KebutuhanPegawaiSnapshot {
  byFormasiId: Map<
    string,
    { kebutuhan: number; existing: number; adaKebutuhanTahunIni: boolean }
  >;
}
```
to:
```ts
export interface KebutuhanPegawaiSnapshot {
  byFormasiId: Map<
    string,
    { kebutuhan: number; adaKebutuhanTahunIni: boolean }
  >;
}
```

- [ ] **Step 5: Update `PrismaPetaJabatanRepository.ts`**

Remove `existing` from `KebutuhanRow` (around line 52):
```ts
type KebutuhanRow = { formasiJabatanId: string; kebutuhan: number; existing: number };
```
to:
```ts
type KebutuhanRow = { formasiJabatanId: string; kebutuhan: number };
```

Remove `existing: true` from the `select` (around line 203):
```ts
      select: { formasiJabatanId: true, kebutuhan: true, existing: true },
```
to:
```ts
      select: { formasiJabatanId: true, kebutuhan: true },
```

Remove `existing:` from the two snapshot-construction sites (around lines 274 and 313 — read the surrounding ~10 lines at each to find the exact object literal, since these sit inside larger map/reduce expressions not reproduced verbatim here; delete just the `existing: ...` property from each).

- [ ] **Step 6: Run tests, confirm pass**

```bash
pnpm vitest run tests/peta-jabatan.test.ts tests/kesehatan-data-pegawai.test.ts tests/pohon-unit-kerja.test.ts
```

- [ ] **Step 7: Type-check**

```bash
pnpm type-check
```

Expected: `peta-jabatan-view.tsx` and `ProyeksiPerencanaan.ts` still fail (Tasks 12, 14 fix them).

- [ ] **Step 8: Commit**

```bash
git add src/core/use-cases/abk/PetaJabatan.ts src/core/repositories/IPetaJabatanRepository.ts src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts tests/peta-jabatan.test.ts tests/kesehatan-data-pegawai.test.ts tests/pohon-unit-kerja.test.ts
git commit -m "feat(abk): drop existingManual/gapManual/existing from PetaJabatan"
```

---

## Task 12: `peta-jabatan-view.tsx` — drop Manual column

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-view.tsx`
- Test: none exist for this component today (confirmed via search); verified via `pnpm type-check` + manual check.

**Interfaces:**
- Consumes: `PetaFormasi` (Task 11, no `existingManual`/`gapManual`).
- Produces: nothing consumed by later tasks (leaf UI).

- [ ] **Step 1: Drop `existingManual` from totals**

Change:
```ts
  const totals = rows.reduce(
    (acc, formasi) => ({
      kebutuhan: acc.kebutuhan + formasi.kebutuhan,
      existingManual: acc.existingManual + formasi.existingManual,
      existingAktual: acc.existingAktual + formasi.existingAktual,
      gapAktual: acc.gapAktual + formasi.gapAktual,
    }),
    { kebutuhan: 0, existingManual: 0, existingAktual: 0, gapAktual: 0 }
  );
```
to:
```ts
  const totals = rows.reduce(
    (acc, formasi) => ({
      kebutuhan: acc.kebutuhan + formasi.kebutuhan,
      existingAktual: acc.existingAktual + formasi.existingAktual,
      gapAktual: acc.gapAktual + formasi.gapAktual,
    }),
    { kebutuhan: 0, existingAktual: 0, gapAktual: 0 }
  );
```

- [ ] **Step 2: Drop the Manual column header**

Change:
```tsx
            <TableHead className="text-center">Kebutuhan</TableHead>
            <TableHead className="text-center">
              <span className="inline-flex items-center justify-center gap-1">
                Manual
                <BadgeTooltip content="Kebutuhan yang diinput manual — pembanding terhadap Aktual (pegawai yang benar-benar terpetakan).">
                  <Info className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                </BadgeTooltip>
              </span>
            </TableHead>
            <TableHead className="text-center">Aktual</TableHead>
            <TableHead className="text-center">Gap</TableHead>
```
to:
```tsx
            <TableHead className="text-center">Kebutuhan</TableHead>
            <TableHead className="text-center">Terisi</TableHead>
            <TableHead className="text-center">Gap</TableHead>
```

(Renamed "Aktual" → "Terisi": with "Manual" gone there is nothing left to disambiguate from, and "Terisi" matches the wording used in the InsightBand headline on the Ringkasan page.)

Drop the now-unused `Info` icon and `BadgeTooltip` import if nothing else in the file uses them — check with `grep -n "Info\b\|BadgeTooltip" peta-jabatan-view.tsx` before deleting either import; `BadgeTooltip` is also used by `EmployeeIdentity` (line 39) for the employee name tooltip, so keep that import — only remove the `Info` import from `lucide-react` if `Info` has no other use in the file.

- [ ] **Step 3: Fix `colSpan`**

Change:
```tsx
            <TableEmpty
              colSpan={7}
```
to:
```tsx
            <TableEmpty
              colSpan={6}
```

- [ ] **Step 4: Drop the Manual cell and footnote**

Change:
```tsx
              <TableCell className="text-center align-top text-muted-foreground tabular-nums">
                {formasi.existingManual}
              </TableCell>
              <TableCell className="text-center align-top font-medium tabular-nums">
                {formasi.existingAktual}
              </TableCell>
              <TableCell
                className={`text-center align-top font-semibold tabular-nums ${gapClass(
                  formasi.gapAktual
                )}`}
              >
                {formatGap(formasi.gapAktual)}
                {formasi.gapManual !== formasi.gapAktual && (
                  <div className="mt-1 text-[11px] font-normal text-muted-foreground">
                    Manual {formatGap(formasi.gapManual)}
                  </div>
                )}
              </TableCell>
```
to:
```tsx
              <TableCell className="text-center align-top font-medium tabular-nums">
                {formasi.existingAktual}
              </TableCell>
              <TableCell
                className={`text-center align-top font-semibold tabular-nums ${gapClass(
                  formasi.gapAktual
                )}`}
              >
                {formatGap(formasi.gapAktual)}
              </TableCell>
```

- [ ] **Step 5: Drop the Manual footer cell**

Change:
```tsx
              <TableCell className="text-center font-semibold text-muted-foreground tabular-nums">
                {totals.existingManual}
              </TableCell>
              <TableCell className="text-center font-semibold tabular-nums">
                {totals.existingAktual}
              </TableCell>
```
to:
```tsx
              <TableCell className="text-center font-semibold tabular-nums">
                {totals.existingAktual}
              </TableCell>
```

- [ ] **Step 6: Type-check**

```bash
pnpm type-check
```

- [ ] **Step 7: Manual check**

```bash
pnpm dev
```

Open `/perencanaan/peta-jabatan`, confirm the table has columns Formasi Jabatan / Pegawai Pengisi / Kebutuhan / Terisi / Gap / Aksi (6 total), no "Manual" column, no footnote under Gap.

- [ ] **Step 8: Commit**

```bash
git add "src/app/(dashboard)/perencanaan/peta-jabatan/peta-jabatan-view.tsx"
git commit -m "feat(abk): drop Manual column from Peta Jabatan table"
```

---

## Task 13: `formasi/[id]/page.tsx` — drop Existing Manual column

**Files:**
- Modify: `src/app/(dashboard)/perencanaan/formasi/[id]/page.tsx`
- Test: none exist for this component today (confirmed via search); verified via `pnpm type-check` + manual check.

**Interfaces:**
- Consumes: `KebutuhanPegawai.toJSON()` (Task 2, no `existing`).
- Produces: nothing consumed by later tasks (leaf UI).

- [ ] **Step 1: Drop the header column**

Change:
```tsx
                <TableHead>Tahun</TableHead>
                <TableHead className="text-right">Kebutuhan</TableHead>
                <TableHead className="text-right">Existing Aktual</TableHead>
                <TableHead className="text-right">Existing Manual</TableHead>
                <TableHead className="text-right">Selisih Aktual</TableHead>
                <TableHead>Rincian Jenjang</TableHead>
                <TableHead className="text-right" />
```
to:
```tsx
                <TableHead>Tahun</TableHead>
                <TableHead className="text-right">Kebutuhan</TableHead>
                <TableHead className="text-right">Terisi</TableHead>
                <TableHead className="text-right">Selisih</TableHead>
                <TableHead>Rincian Jenjang</TableHead>
                <TableHead className="text-right" />
```

(Renamed "Existing Aktual"→"Terisi" and "Selisih Aktual"→"Selisih" for the same reason as Task 12: no more "Manual" to disambiguate from.)

- [ ] **Step 2: Fix the `colSpan`**

Change:
```tsx
                <TableEmpty
                  colSpan={7}
```
to:
```tsx
                <TableEmpty
                  colSpan={6}
```

- [ ] **Step 3: Drop the Existing Manual cell**

Change:
```tsx
                    <TableCell className="text-right text-muted-foreground">
                      {existingAktual}
                    </TableCell>
                    <TableCell className="text-right">
                      <span
                        className={
                          k.existing !== existingAktual
                            ? "text-warning"
                            : "text-muted-foreground"
                        }
                      >
                        {k.existing}
                      </span>
                    </TableCell>
```
to:
```tsx
                    <TableCell className="text-right text-muted-foreground">
                      {existingAktual}
                    </TableCell>
```

- [ ] **Step 4: Type-check**

```bash
pnpm type-check
```

- [ ] **Step 5: Manual check**

```bash
pnpm dev
```

Open `/perencanaan/formasi/{any-formasi-id}`, confirm "Kebutuhan per Tahun" table has 6 columns (Tahun / Kebutuhan / Terisi / Selisih / Rincian Jenjang / aksi), no "Existing Manual" column.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(dashboard)/perencanaan/formasi/[id]/page.tsx"
git commit -m "feat(abk): drop Existing Manual column from formasi detail"
```

---

## Task 14: `ProyeksiPerencanaan.ts` — drop `existing` pass-through

**Files:**
- Modify: `src/core/use-cases/abk/ProyeksiPerencanaan.ts:220-225`
- Modify: `tests/proyeksi-perencanaan.test.ts:77,131`

**Interfaces:**
- Consumes: `PetaJabatanFormasiSnapshot`/`KebutuhanPegawaiSnapshot` (Task 11, no `existing`).
- Produces: nothing consumed by later tasks (leaf use case for this plan's purposes).

- [ ] **Step 1: Adjust the test fixture first**

In `tests/proyeksi-perencanaan.test.ts`, around line 77, delete the line:
```ts
          existing: kebutuhan.byFormasiId.get(f.id)?.existing ?? 0,
```
and around line 131, delete the line:
```ts
                existing: 0,
```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm vitest run tests/proyeksi-perencanaan.test.ts
```

Expected: FAIL to compile — the test fixture builds a `PetaJabatanFormasiSnapshot`-shaped object; at this point in the plan (Task 11 already landed) that type no longer has `existing`, so the extra property triggers a TypeScript excess-property error if the object is passed to a typed parameter directly, or is simply silently accepted if spread — either way, confirm by running and reading the actual output before Step 3.

- [ ] **Step 3: Update `ProyeksiPerencanaan.ts`**

Change (around line 220-225):
```ts
      const formasi: PetaJabatanFormasiSnapshot[] = baseline.formasi.map((f) => ({
        ...f,
        kebutuhan: kebutuhanMap.get(f.id)?.kebutuhan ?? 0,
        existing: kebutuhanMap.get(f.id)?.existing ?? 0,
        adaKebutuhanTahunIni: kebutuhanMap.has(f.id),
      }));
```
to:
```ts
      const formasi: PetaJabatanFormasiSnapshot[] = baseline.formasi.map((f) => ({
        ...f,
        kebutuhan: kebutuhanMap.get(f.id)?.kebutuhan ?? 0,
        adaKebutuhanTahunIni: kebutuhanMap.has(f.id),
      }));
```

- [ ] **Step 4: Run tests, confirm pass**

```bash
pnpm vitest run tests/proyeksi-perencanaan.test.ts
```

- [ ] **Step 5: Type-check**

```bash
pnpm type-check
```

Expected: PASS across the whole `src/` domain/infra/UI tree now — everything left is the ABK import pipeline (Tasks 15-16).

- [ ] **Step 6: Commit**

```bash
git add src/core/use-cases/abk/ProyeksiPerencanaan.ts tests/proyeksi-perencanaan.test.ts
git commit -m "feat(abk): drop existing pass-through from ProyeksiPerencanaan"
```

---

## Task 15: Import parser — `parse-abk-workbook.ts` + `import-types.ts`

**Files:**
- Modify: `src/core/use-cases/abk/import-types.ts:17-20`
- Modify: `src/infrastructure/abk/parse-abk-workbook.ts:25-85`
- Modify: `tests/abk-import.test.ts:88,105-106,208-212`

**Interfaces:**
- Consumes: nothing new.
- Produces: `AbkHeadcount`/`AbkAnnualHeadcount` reduced to `{ kebutuhan: number }` (annual keeps `tahun`) — Task 16 (`import-abk-database.ts`/`import-build-plan.ts`) consumes this trimmed shape.

- [ ] **Step 1: Adjust the failing tests first**

In `tests/abk-import.test.ts`:
- Around line 88, delete the assertion line `assert.equal(pengelola?.snapshot.existing, 2);` (the fixture's `snapshot` no longer carries `existing`).
- Around line 105-106, in a fixture object, delete the lines `existing: 7,` and `selisih: 8,`.
- Around line 208-212, in a fixture, change:
  ```ts
            snapshot: { kebutuhan: 2, existing: 1, selisih: 1 },
            tahun: [
              { tahun: 2025, kebutuhan: 2, existing: 1, selisih: 1 },
              { tahun: 2026, kebutuhan: 3, existing: 1, selisih: 2 },
              { tahun: 2027, kebutuhan: 4, existing: 1, selisih: 3 },
  ```
  to:
  ```ts
            snapshot: { kebutuhan: 2 },
            tahun: [
              { tahun: 2025, kebutuhan: 2 },
              { tahun: 2026, kebutuhan: 3 },
              { tahun: 2027, kebutuhan: 4 },
  ```

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm vitest run tests/abk-import.test.ts
```

Expected: FAIL (fixtures now smaller than the type the parser/plan code still expects, or the deleted assertion made an existing "green" test trivially pass — confirm by reading actual output; the meaningful red comes from Step 4's type-check once the type shrinks and other test lines at 278/293/390, touched in Task 16, still reference `existing`).

- [ ] **Step 3: Update `import-types.ts`**

Change:
```ts
export interface AbkHeadcount {
  kebutuhan: number;
  existing: number;
  selisih: number;
}
```
to:
```ts
export interface AbkHeadcount {
  kebutuhan: number;
}
```

(`AbkAnnualHeadcount extends AbkHeadcount` — no change needed there, it inherits the trimmed shape automatically.)

- [ ] **Step 4: Update `parse-abk-workbook.ts`**

Change:
```ts
const ZERO_HEADCOUNT: AbkHeadcount = {
  kebutuhan: 0,
  existing: 0,
  selisih: 0,
};
```
to:
```ts
const ZERO_HEADCOUNT: AbkHeadcount = {
  kebutuhan: 0,
};
```

Change `readHeadcount` (the sheet still physically has 3 columns per year — kebutuhan/existing/selisih at offsets `[offset, offset+1, offset+2]` — only `values[0]` is read now):
```ts
function readHeadcount(row: WorkbookRow, offset: number): AbkHeadcount | null {
  const values = [row[offset], row[offset + 1], row[offset + 2]].map(number);
  if (values.every((value) => value === null)) return null;
  return {
    kebutuhan: values[0] ?? 0,
    existing: values[1] ?? 0,
    selisih: values[2] ?? 0,
  };
}
```
to:
```ts
function readHeadcount(row: WorkbookRow, offset: number): AbkHeadcount | null {
  const values = [row[offset], row[offset + 1], row[offset + 2]].map(number);
  if (values.every((value) => value === null)) return null;
  return {
    kebutuhan: values[0] ?? 0,
  };
}
```

Change `addHeadcount`:
```ts
function addHeadcount(a: AbkHeadcount, b: AbkHeadcount): AbkHeadcount {
  return {
    kebutuhan: a.kebutuhan + b.kebutuhan,
    existing: a.existing + b.existing,
    selisih: a.selisih + b.selisih,
  };
}
```
to:
```ts
function addHeadcount(a: AbkHeadcount, b: AbkHeadcount): AbkHeadcount {
  return {
    kebutuhan: a.kebutuhan + b.kebutuhan,
  };
}
```

- [ ] **Step 5: Run tests, confirm pass**

```bash
pnpm vitest run tests/abk-import.test.ts
```

Expected: still some failures if lines 278/293/390 (Task 16's territory) haven't been touched yet — confirm the *remaining* failures are only in code this task didn't touch (`import-build-plan.ts`/`import-abk-database.ts` consumers), not in the parser itself.

- [ ] **Step 6: Commit**

```bash
git add src/core/use-cases/abk/import-types.ts src/infrastructure/abk/parse-abk-workbook.ts tests/abk-import.test.ts
git commit -m "feat(abk): stop parsing existing/selisih columns from ABK workbook"
```

---

## Task 16: Import plan builder + database writer

**Files:**
- Modify: `src/core/use-cases/abk/import-build-plan.ts:62,103,188-193,250-256,365-378`
- Modify: `src/infrastructure/abk/import-abk-database.ts:98,168,180`
- Modify: `tests/abk-import.test.ts:278,293,390`

**Interfaces:**
- Consumes: `AbkHeadcount` (Task 15, `{ kebutuhan }` only).
- Produces: nothing consumed by later tasks — this is the last code task; Task 17 is docs-only.

- [ ] **Step 1: Adjust the failing test lines first**

In `tests/abk-import.test.ts`:
- Around line 278, delete the assertion `assert.equal(plan.kebutuhanUpserts[1].existing, 1);`.
- Around line 293 and 390, delete the `existing: row.existing,` line from whatever fixture/mapping object it's in (read the surrounding ~10 lines at each to confirm context before deleting — these sit inside larger object literals not reproduced verbatim here).

- [ ] **Step 2: Run to confirm failure**

```bash
pnpm vitest run tests/abk-import.test.ts
```

Expected: FAIL — `import-build-plan.ts` still reads/writes `existing` on types that no longer have it (`AbkFormasiSnapshot`/`AbkKebutuhanSnapshot`/plan builder types), so this fails to type-check.

- [ ] **Step 3: Update `import-build-plan.ts`**

Read the file's full current content first — it's substantial (400+ lines) and this plan only names the specific `existing` touch-points found by search; other logic in the file is untouched:

```bash
grep -n "existing" src/core/use-cases/abk/import-build-plan.ts
```

For each hit, apply this pattern:
- Type definitions at (originally) lines 62 and 103 (`AbkFormasiSnapshot`/plan-item types with `existing: number;`): delete that line from the interface.
- The equality check inside `annualNeedsMatch` (originally lines 250-256):
  ```ts
  function annualNeedsMatch(
    existing: AbkKebutuhanSnapshot | undefined,
    desired: AbkAnnualHeadcount
  ): boolean {
    return (
      existing &&
        existing.kebutuhan === desired.kebutuhan &&
        existing.existing === desired.existing
    );
  }
  ```
  Note: the parameter here is *named* `existing` (a local variable holding "the existing DB row", unrelated to the field being removed — same naming collision noted in Task 5 Step 3). Only delete the `existing.existing === desired.existing` condition line:
  ```ts
  function annualNeedsMatch(
    existing: AbkKebutuhanSnapshot | undefined,
    desired: AbkAnnualHeadcount
  ): boolean {
    return existing && existing.kebutuhan === desired.kebutuhan;
  }
  ```
- The plan-builder object construction (originally around line 365-378) that includes `existing: annual.existing,`: delete that one property line from the object literal, keep every sibling property.

- [ ] **Step 4: Update `import-abk-database.ts`**

Change the snapshot select (around line 90-100):
```ts
      select: {
        id: true,
        formasiJabatanId: true,
        tahun: true,
        kebutuhan: true,
        existing: true,
      },
```
to:
```ts
      select: {
        id: true,
        formasiJabatanId: true,
        tahun: true,
        kebutuhan: true,
      },
```

Change the upsert (around line 163-182):
```ts
    for (const data of plan.kebutuhanUpserts) {
      const values = {
        formasiJabatanId: data.formasiJabatanId,
        tahun: data.tahun,
        kebutuhan: data.kebutuhan,
        existing: data.existing,
      };
      await tx.kebutuhanPegawai.upsert({
        where: {
          formasiJabatanId_tahun: {
            formasiJabatanId: values.formasiJabatanId,
            tahun: values.tahun,
          },
        },
        create: { id: data.id, ...values },
        update: {
          kebutuhan: values.kebutuhan,
          existing: values.existing,
        },
      });
    }
```
to:
```ts
    for (const data of plan.kebutuhanUpserts) {
      const values = {
        formasiJabatanId: data.formasiJabatanId,
        tahun: data.tahun,
        kebutuhan: data.kebutuhan,
      };
      await tx.kebutuhanPegawai.upsert({
        where: {
          formasiJabatanId_tahun: {
            formasiJabatanId: values.formasiJabatanId,
            tahun: values.tahun,
          },
        },
        create: { id: data.id, ...values },
        update: {
          kebutuhan: values.kebutuhan,
        },
      });
    }
```

- [ ] **Step 5: Run tests, confirm pass**

```bash
pnpm vitest run tests/abk-import.test.ts
```

- [ ] **Step 6: Full type-check and lint**

```bash
pnpm type-check
pnpm lint
```

Expected: both clean — this is the last production-code task.

- [ ] **Step 7: Commit**

```bash
git add src/core/use-cases/abk/import-build-plan.ts src/infrastructure/abk/import-abk-database.ts tests/abk-import.test.ts
git commit -m "feat(abk): stop writing existing to KebutuhanPegawai on import"
```

---

## Task 17: ADR + docs

**Files:**
- Create: `docs/decisions/2026-08-31-retire-existing-manual.md`
- Modify: `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` (add revision note near decision #8)
- Modify: `docs/api.md`
- Modify: `docs/modules/perencanaan-abk.md`
- Test: none (docs-only).

**Interfaces:**
- Consumes: nothing (docs reference the finished code from Tasks 1-16).
- Produces: nothing (terminal task before final verification).

- [ ] **Step 1: Write the new ADR**

Create `docs/decisions/2026-08-31-retire-existing-manual.md`:

```markdown
# ADR: `existing` Manual Retired — `PenugasanJabatan` Aktual Satu-Satunya Sumber Terisi

- Tanggal: 2026-08-31
- Status: Diterima, diimplementasikan

## Konteks

`KebutuhanPegawai.existing` adalah angka "terisi" yang diketik manual dari
kolom angka di workbook ABK Kepka 182 saat impor. Sejak import juga
menciptakan `PenugasanJabatan` (penugasan aktual) dari roster nama pegawai
yang cocok — sumber terpisah, dibangun dari data yang berbeda (roster nama,
bukan tally angka) — aplikasi punya dua angka "berapa terisi" untuk formasi
yang sama. `existing` tidak pernah diperbarui kecuali re-impor workbook,
sehingga makin lama makin basi dibanding penugasan aktual yang berubah
seiring mutasi/promosi/pegawai keluar-masuk.

Tiga permukaan UI (Peta Jabatan, riwayat kebutuhan formasi, Ringkasan ABK)
menampilkan keduanya berdampingan sebagai "manual vs aktual", dengan fitur
`ValidasiExisting` khusus mendeteksi selisihnya sebagai "perlu validasi" — pola
rekonsiliasi ala spreadsheet yang bertentangan dengan tujuan Menara
menggantikan workbook (lihat `docs/decisions/2026-08-29-katalog-jabatan-kanonis.md`).

## Keputusan

`KebutuhanPegawai.existing` dihapus dari skema. `PenugasanJabatan` aktual
(dihitung live lewat `classifyWorkforceSnapshot`) menjadi satu-satunya sumber
"berapa terisi" di seluruh aplikasi — Peta Jabatan, Ringkasan ABK, riwayat
kebutuhan formasi, proyeksi multi-tahun. Fitur `ValidasiExisting` dan seluruh
UI pembanding manual-vs-aktual dihapus. Parser impor ABK berhenti membaca
kolom existing/selisih dari workbook sama sekali — bukan cuma berhenti
menyimpannya.

Ini **menggantikan** keputusan #8 di
`docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` ("Kolom `existing`
manual tetap di halaman rekap/validasi").

## Konsekuensi

**Positif:** satu sumber kebenaran; admin tidak perlu mengetik ulang angka
yang sudah bisa dihitung dari penugasan nyata; fitur "perlu validasi" yang
membingungkan (dua angka mirip nama, beda arti) hilang.

**Negatif:** histori "apa yang tercatat di workbook saat impor" tidak lagi
tersimpan di DB. Kalau perlu audit terhadap workbook sumber, buka file impor
asli — bukan masalah, karena workbook cuma pengisian awal, bukan sumber
kebenaran berkelanjutan.

**Netral:** `kebutuhan` (alokasi/kebutuhan tahunan hasil analisis beban
kerja) tidak berubah — ADR ini murni soal angka *terisi*, bukan angka
*kebutuhan*.
```

- [ ] **Step 2: Revise the old ADR**

In `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md`, find decision #8 in the table (`| 8 | Halaman proyeksi menampilkan kebutuhan vs proyeksi saja. Kolom \`existing\` manual tetap di halaman rekap/validasi. |`) and add a line directly below the table (same pattern as how the doc already handles "Stage 4: selesai, **tanpa migrasi** (lihat revisi Keputusan 18 di bawah)" in its header):

```markdown
> **Revisi 2026-08-31:** Keputusan #8 digantikan oleh
> `docs/decisions/2026-08-31-retire-existing-manual.md` — kolom `existing`
> manual dihapus dari skema, bukan lagi dipertahankan di halaman
> rekap/validasi.
```

- [ ] **Step 3: Update `docs/api.md`**

Find the `GET /api/v1/kebutuhan-pegawai` and `POST /api/v1/kebutuhan-pegawai` documentation and remove `existing` from any example request/response body shown. Find `GET /api/v1/dashboard/rekap-abk` documentation and change its documented response shape from `{ rekap, validasi }` to `{ rekap }`.

- [ ] **Step 4: Update `docs/modules/perencanaan-abk.md`**

```bash
grep -n "existing\|validasi\|ValidasiExisting" docs/modules/perencanaan-abk.md
```

For each hit describing the old manual-vs-aktual comparison or the `ValidasiExisting`/"perlu validasi" feature, rewrite the paragraph to describe the new state: single computed "terisi" number from `PenugasanJabatan`, no manual comparison feature.

- [ ] **Step 5: Commit**

```bash
git add docs/decisions/2026-08-31-retire-existing-manual.md docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md docs/api.md docs/modules/perencanaan-abk.md
git commit -m "docs(abk): ADR — existing manual retired, update api docs"
```

---

## Task 18: Final full verification

**Files:** none modified — this task only runs checks.

**Interfaces:**
- Consumes: everything from Tasks 1-17.
- Produces: nothing — terminal task.

- [ ] **Step 1: Full type-check**

```bash
pnpm type-check
```

Expected: 0 errors.

- [ ] **Step 2: Full lint**

```bash
pnpm lint
```

Expected: 0 errors in `src/` (pre-existing warnings in vendor/tooling files are not this plan's concern).

- [ ] **Step 3: Full test suite**

```bash
pnpm test
```

Expected: all tests pass, none skipped-unexpectedly. Compare the pass count against the pre-plan baseline (729 passed / 3 skipped, per the most recent session run) — the count should be close (a few tests removed in Task 8, none added) but not lower for reasons other than the deletions this plan made deliberately.

- [ ] **Step 4: Manual smoke pass**

```bash
pnpm dev
```

Walk through, confirming no console errors and no leftover "existing"/"manual"/"perlu validasi" UI anywhere in the ABK flow:
- `/perencanaan` — InsightBand + flat satker table, no expand rows.
- `/perencanaan/peta-jabatan` — table with Terisi/Gap columns, no Manual column.
- `/perencanaan/formasi/{id}` — riwayat kebutuhan table with Terisi/Selisih columns, no Existing Manual.
- `/perencanaan/formasi/{id}/kebutuhan` — form with only Tahun/Kebutuhan (+ rincian jenjang), no Existing field.

- [ ] **Step 5: Report**

Summarize for the user: files touched (list from `git log --oneline` across this plan's commits), verification commands run and their results, and explicitly confirm nothing was committed to a shared remote and no DB migration ran against anything but the local dev database.
