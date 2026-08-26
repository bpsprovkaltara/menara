# Desain Alur Usul-Setujui ABK untuk KEPALA

- **Tanggal:** 2026-08-26
- **Status:** Draf — menunggu keputusan product owner pada 4 pertanyaan terbuka (§6)
- **Sumber:** `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` "Ditunda" (alur usul-setujui KEPALA); `plans/improve-2026-08-26/017-spike-abk-usul-setujui-kepala-workflow.md`
- **Lingkup:** Menara-side saja — entity, use case, repository, route, UI. Sync API, outbox, dan PII-minimization tidak disentuh (invariant CLAUDE.md dijaga).

Dokumen ini ditulis non-interaktif (fallback brainstorming skill). 4 pertanyaan terbuka di §6 perlu keputusan product owner sebelum spec ini siap dieksekusi.

---

## 1. Masalah

Hari ini KEPALA read-only terhadap `rencana_penugasan` (workforce planning):

- `GET /api/v1/rencana-penugasan` → `requireRole([SUPER_ADMIN, ADMIN, KEPALA])` (read OK, scoped via `resolveUnitScopeForSession`).
- `POST`/`PATCH`/`DELETE` → `requireWrite()` (ADMIN/SUPER_ADMIN only; KEPALA bukan anggota `WRITE_ROLES` per `CLAUDE.md`).

ADR `2026-08-03-perencanaan-abk-multi-tahun.md` Keputusan 3: "Rencana ditulis ADMIN/SUPER_ADMIN saja; KEPALA read-only." ADR header: "alur usul-setujui KEPALA masih ditunda" — ditunda sebagai near-term increment yang sah, bukan ditolak.

Tujuan: KEPALA dapat **mengusulkan** pergerakan pegawai (mutasi/promosi/keluar) untuk **disetujui** ADMIN sebelum menjadi `RencanaPenugasan` aktif. Tidak ada SSO, tidak ada write-back Kinara, tidak ada Sync API change.

## 2. Konteks teknis saat ini

### 2.1 Entity `RencanaPenugasan` (src/core/entities/RencanaPenugasan.ts)

Field: `id, tahun, jenis, pegawaiId, formasiJabatanId, periodeId, tanggalEfektif, jumlah, catatan, createdById, realisasiPada, realisasiPenugasanId, createdAt, updatedAt, deletedAt`.

**Tidak ada field status usulan.** `realisasiPada !== null` = penanda "sudah direalisasikan" (idempotency guard + compare-and-swap dari Plan 004). Kontrak entity: baris = rencana aktif yang ditulis ADMIN, eligible untuk realisasi.

### 2.2 Use cases (src/core/use-cases/rencana-penugasan/)

`CreateRencanaPenugasan`, `UpdateRencanaPenugasan`, `DeleteRencanaPenugasan`, `RealisasiRencanaPenugasan`. `RealisasiRencanaPenugasan` sudah punya compare-and-swap race guard (Plan 004: `updateMany where realisasiPada:null` + `ConflictError`).

### 2.3 Scope KEPALA

`resolveUnitScopeForSession(session)` → `string[]` (subtree unit). `[]` = scope kosong sah (empty-state eksplisit, jangan pernah jadi query tak terbatas). ADR Keputusan 17: scope lintas satker pakai aturan **satu ujung** (asal ATAU tujuan dalam subtree).

### 2.4 Precedent "advisory enforced": `SaranPromosi`

`src/core/use-cases/abk/SaranPromosi.ts` — read-only/advisory, menyarankan promosi tapi user harus manual buat rencana (tidak auto-apply). **Bukan shape yang sama** — `SaranPromosi` tidak persist proposal state; usul-setujui butuh proposal persisted yang stateful.

## 3. Yang dijaga (invariant)

- **Kontrak `RencanaPenugasan` tidak berubah:** baris `RencanaPenugasan` tetap = rencana aktif ADMIN-authored, eligible realisasi. Menambah status PROPOSED ke entity yang sama akan mengubah kontrak realisasi (guard harus cek status juga) — risiko menyebar.
- **Scope KEPALA invariant (CLAUDE.md):** proposal KEPALA harus dibatasi subtree scope-nya. `[]` = scope kosong, tidak boleh mengusulkan apa pun. Tidak boleh diam-diam melebar.
- **Realisasi guard (Plan 004):** proposal yang belum disetujui TIDAK boleh bisa direalisasikan. Guard realisasi tetap `realisasiPada:null` compare-and-swap; tambahan guard "status approved" jika proposal jadi bagian entity.
- **Audit trail:** siapa mengusulkan, siapa menyetujui/menolak, kapan — semua tercatat (`recordAuditLog`).
- **Sync API / outbox / PII:** tidak disentuh. Proposal adalah data internal Menara, tidak masuk outbox pegawai.

## 4. Pendekatan (2-3 dengan trade-offs)

### Pendekatan A: Status baru di `RencanaPenugasan`

Tambah field `statusUsulan: "PROPOSED" | "APPROVED" | "REJECTED" | "ACTIVE"` (default ACTIVE untuk baris ADMIN-authored lama) + `proposedById`, `approvedById`, `approvedAt`.

- **Trade-off (+):** satu entity, satu tabel, satu audit trail. Realisasi guard tinggal tambah `statusUsulan === "ACTIVE"`.
- **Trade-off (−):** mengubah kontrak entity — `RencanaPenugasan` tidak lagi = "rencana aktif eligible realisasi", melainkan "rencana atau proposal". Semua query read (list, detail, peta jabatan overlay) harus filter `statusUsulan !== "PROPOSED"`. `RealisasiRencanaPenugasan` guard bertambah. UI list rencana aktif harus exclude PROPOSED. Blast radius besar: setiap konsumen `RencanaPenugasan` harus sadar status.

### Pendekatan B: Entity `UsulanRencana` lightweight terpisah (REKOMENDASI)

Tabel baru `usulan_rencana` dengan field: `id, tahun, jenis, pegawaiId, formasiJabatanId, periodeId, tanggalEfektif, jumlah, catatan, proposedById, status ("PENDING"|"APPROVED"|"REJECTED"), reviewedById, reviewedAt, reviewerCatatan, createdById, createdAt, updatedAt, deletedAt, rencanaId (FK nullable, diisi saat approved → buat RencanaPenugasan).`

- **Trade-off (+):** kontrak `RencanaPenugasan` tetap utuh (baris = rencana aktif eligible realisasi). Realisasi guard tidak berubah. Query read rencana aktif tidak terdampak. Audit trail bersih: proposal lifecycle terpisah dari rencana lifecycle. Approval = transisi: `UsulanRencana.status → APPROVED` + `create RencanaPenugasan` dalam satu transaksi (mirror `TetapkanKepalaSatker` pattern: tx + `recordAuditLog`).
- **Trade-off (−):** dua entity/tabel. Duplikasi field shape (tahun/jenis/pegawaiId/...). Tapi field itu stable, tidak churn. Mapping `UsulanRencana → RencanaPenugasan` saat approval adalah DTO mapping sederhana.

### Pendekatan C: `RencanaPenugasan` + flag `proposedBy` + `approvedBy` (tanpa status enum)

Setiap baris punya `proposedById` (KEPALA) dan `approvedById` (ADMIN). Baris dengan `proposedById !== null && approvedById === null` = pending. Realisasi guard: `approvedById !== null`.

- **Trade-off (+):** satu tabel, tidak ada enum status baru.
- **Trade-off (−):** status implisit dari kombinasi nullable flag — ambigu (apa bedanya `proposedById=null` baris ADMIN vs `proposedById=null, approvedById=null`? Hard to reason). Reject tidak punya tempat tersendiri (harus soft-delete? keep dengan flag?). Audit trail reject lemah. Tidak sebersih A atau B.

## 5. Rekomendasi: Pendekatan B

Alasan:
1. **Kontrak `RencanaPenugasan` utuh** — blast radius minimal, realisasi guard (Plan 004) tidak berubah, konsumen read tidak terdampak.
2. **Audit trail bersih** — proposal lifecycle (usul → review → approve/reject) terpisah dari rencana lifecycle (create → realisasi). Mirror precedent `TetapkanKepalaSatker` (tx + auditLog, guard-before-write).
3. **Reject punya tempat** — `status: "REJECTED"` + `reviewerCatatan` dipertahankan untuk audit, tidak dihapus.
4. **Approval = transisi atomik** — `UsulanRencana.status → APPROVED` + `create RencanaPenugasan` + `recordAuditLog` dalam satu `$transaction` (mirror `TetapkanKepalaSatker`).

### 5.1 Skema (Pendekatan B)

```prisma
model UsulanRencana {
  id              String   @id @default(uuid())
  tahun           Int
  jenis           JenisRencana
  pegawaiId       String?  @map("pegawai_id") // null untuk PEGAWAI_BARU
  formasiJabatanId String? @map("formasi_jabatan_id") // null untuk KELUAR
  periodeId       String?  @map("periode_id")
  tanggalEfektif  DateTime? @map("tanggal_efektif") @db.Date
  jumlah          Int      @default(1)
  catatan         String?
  proposedById    String   @map("proposed_by_id")
  status          UsulanStatus @default(PENDING)
  reviewedById    String?  @map("reviewed_by_id")
  reviewedAt      DateTime? @map("reviewed_at")
  reviewerCatatan String?  @map("reviewer_catatan")
  rencanaId       String?  @map("rencana_id") // FK ke RencanaPenugasan, diisi saat approved
  createdById     String?  @map("created_by_id")
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")
  deletedAt       DateTime? @map("deleted_at")

  pegawai         Pegawai?          @relation(fields: [pegawaiId], references: [id])
  formasiJabatan  FormasiJabatan?  @relation(fields: [formasiJabatanId], references: [id])
  rencana         RencanaPenugasan? @relation(fields: [rencanaId], references: [id])
  proposedBy      User              @relation("UsulanRencanaProposedBy", fields: [proposedById], references: [id])
  reviewedBy      User?             @relation("UsulanRencanaReviewedBy", fields: [reviewedById], references: [id])

  @@index([status])
  @@index([proposedById])
  @@map("usulan_rencana")
}

enum UsulanStatus {
  PENDING
  APPROVED
  REJECTED
}
```

### 5.2 Use cases (urutan layer per CLAUDE.md)

1. **Domain:** `UsulanRencana` entity + `IUsulanRencanaRepository` port + `UsulanRencanaDependents` (scope check).
2. **Test use case:** `tests/usulan-rencana-crud.test.ts` (fake repo, pola `tests/kepala-satker.test.ts`).
3. **Adapter Prisma:** `PrismaUsulanRencanaRepository` + mapper.
4. **Schema Zod:** `src/shared/validations/usulan-rencana.validation.ts`.
5. **Composition:** `src/application/composition/usulan-rencana.ts`.
6. **Route V2:** `src/app/api/v1/usulan-rencana/` — `GET` (list, KEPALA lihat miliknya, ADMIN lihat semua pending), `POST` (KEPALA usul, scoped), `[id]/route.ts` `GET`/`PATCH` (ADMIN approve/reject).
7. **UI:** panel "Usulan KEPALA" di `/perencanaan/rencana` untuk ADMIN; tombol "Usulkan" di detail pegawai/formasi untuk KEPALA.

### 5.3 Guard realisasi

`RealisasiRencanaPenugasan` tetap hanya mengoperasikan `RencanaPenugasan` (baris approved). Proposal `UsulanRencana` tidak pernah eligible realisasi — tidak perlu guard tambahan di realisasi. Approval transisi `UsulanRencana → RencanaPenugasan` adalah satu titik: `ApproveUsulanRencana.execute()` dalam `$transaction` (create `RencanaPenugasan` + set `UsulanRencana.status=APPROVED, rencanaId=<new>, reviewedById, reviewedAt` + `recordAuditLog`). State transition yang tidak boleh race — pakai compare-and-swap pattern Plan 004/005 (`updateMany where status:PENDING` + count check + `ConflictError` bila sudah di-review proses lain).

## 6. Pertanyaan terbuka (perlu keputusan product owner)

Ini pertanyaan bisnis/scope yang tidak bisa dijawab dari kode/docs saja — per CLAUDE.md, ketidakjelasan yang menyentuh izin/scope KEPALA harus berhenti dan minta keputusan.

1. **[Scope] Apakah KEPALA boleh mengusulkan move untuk pegawai di LUAR subtree scope-nya?**
   - Default aman: TIDAK — proposal hanya untuk pegawai/formasi dalam subtree scope KEPALA (asal ATAU tujuan dalam subtree, aturan satu ujung ADR Keputusan 17).
   - Tapi: mungkin KEPALA ingin mengusulkan "pegawai X dari satker lain pindah ke satker saya" — asal di luar subtree, tujuan di dalam. Apakah ini diizinkan?
   - Rekomendasi: batasi ke aturan satu ujung (asal ATAU tujuan dalam subtree) — konsisten dengan `ListRencanaPenugasan`. Jika product owner ingin lebih longgar, butuh keputusan eksplisit + threat review scope.

2. **[Granularitas proposal] Apakah proposal KEPALA butuh target formasi/pegawai spesifik (sama rencana ADMIN), atau boleh looser?**
   - Default: spesifik (pegawaiId + formasiJabatanId + jenis + tahun) — sama input rencana ADMIN. ADMIN review = approve/reject apa adanya.
   - Alternatif: KEPALA usul "saya butuh 1 orang di jabatan Y tahun Z" tanpa pegawai spesifik (formasi-only). ADMIN yang assign pegawai. Ini lebih looser — butuh field `pegawaiId` nullable di UsulanRencana meski jenis=PROMOSI/MUTASI (Pegawai baru = sudah nullable).
   - Rekomendasi: v1 spesifik (pegawaiId wajib untuk PROMOSI/MUTASI, nullable untuk PEGAWAI_BARU/KELUAR — sama rencana ADMIN). Looser = v2.

3. **[Notifikasi] Apakah ADMIN perlu notifikasi/inbox untuk review pending, atau cukup filtered list?**
   - Default v1: filtered list `GET /api/v1/usulan-rencana?status=PENDING` di panel "Usulan KEPALA" — tidak ada push notification. Skala BPS Kaltara kecil, ADMIN cek manual OK.
   - Alternatif: notifikasi/email — lebih kompleks, butuh infra notifikasi yang belum ada di Menara.
   - Rekomendasi: v1 filtered list. Notifikasi = terpisah jika dibutuhkan.

4. **[Konflik] Dua KEPALA usul kombinasi formasi/pegawai sama — first-come-first-served atau ADMIN lihat keduanya?**
   - Default: ADMIN lihat keduanya (dua baris PENDING), ADMIN pilih. Tidak ada auto-dedup. Ini paling transparan.
   - Alternatif: first-come-first-served (PENDING pertama lock kombinasi, kedua ditolak otomatis) — lebih kompleks, butuh unique constraint `(pegawaiId, formasiJabatanId, tahun, status=PENDING)`.
   - Rekomendasi: v1 ADMIN lihat keduanya. Dedup otomatis = v2 jika konflik sering.

## 7. Interaksi dengan Plan 004 (realisasi race)

Plan 004 menutup TOCTOU race di `RealisasiRencanaPenugasan` via compare-and-swap `updateMany where realisasiPada:null`. Pendekatan B tidak mengubah guard itu — `UsulanRencana` tidak eligible realisasi, hanya `RencanaPenugasan` (hasil approval). Tapi: approval transisi `UsulanRencana → RencanaPenugasan` adalah **state transition serupa yang tidak boleh race** — `ApproveUsulanRencana` harus pakai compare-and-swap (`updateMany where status:PENDING` + count check + `ConflictError` bila sudah di-review proses lain), mirror Plan 004/005 pattern. Siapa pun mendesain approve/reject wajib baca Plan 004.

## 8. Test strategy

- **Use case (fake repo):** `tests/usulan-rencana-crud.test.ts` — create proposal (happy, scope violation, pegawai non-aktif), approve (happy, already-approved ConflictError, already-rejected), reject (happy, audit catatan), scope check (KEPALA usul pegawai di luar subtree → AuthorizationError).
- **Route contract:** `tests/usulan-rencana-routes.test.ts` (pola `tests/unit-kerja-kepala-routes.test.ts`) — `POST` requireRole KEPALA + scope, `PATCH` approve/reject requireRole ADMIN, status mapping (PENDING→200, APPROVED→200, ConflictError→409).
- **Race (integration, menara_test):** `tests/usulan-rencana-approve-race.test.ts` (pola `tests/rencana-penugasan-realisasi-race.test.ts`) — dua approve bersamaan → tepat satu sukses + satu ConflictError, tepat satu RencanaPenugasan dibuat.
- **Authz:** `tests/authz.test.ts` + `tests/roles.test.ts` — KEPALA tidak bisa approve/reject, ADMIN bisa, PEGAWAI tidak bisa akses.

## 9. Roadmap implementasi (setelah §6 resolved)

Urutan per CLAUDE.md: entity/port domain → test use case → adapter Prisma + mapper → schema Zod → wiring composition → Route V2 → UI.

1. Migrasi schema `usulan_rencana` + `UsulanStatus` enum.
2. `UsulanRencana` entity + `IUsulanRencanaRepository` port.
3. Test use case (fake repo, 10+ cases).
4. `PrismaUsulanRencanaRepository` + mapper.
5. Schema Zod `usulan-rencana.validation.ts`.
6. Composition `usulan-rencana.ts`.
7. Route V2 `src/app/api/v1/usulan-rencana/`.
8. UI: panel "Usulan KEPALA" (ADMIN) + tombol "Usulkan" (KEPALA).
9. Race integration test (approve concurrency).

## 10. Pre-mortem

- **Risiko: scope KEPALA diam-diam melebar via proposal.** Mitigasi: guard `ApproveUsulanRencana` re-verifikasi scope actor (KEPALA) saat approve, bukan hanya saat create — cegah stale scope (KEPALA kehilangan kepala satker antara usul & approve).
- **Risiko: proposal orphaned (KEPALA dihapus/soft-delete).** Mitigasi: proposal tetap ada untuk audit, tapi UI ADMIN tandai "KEPALA tidak aktif".
- **Risiko: approval race dua ADMIN.** Mitigasi: compare-and-swap `updateMany where status:PENDING` (mirror Plan 004/005).
- **Risiko: kebingungan UI — KEPALA kira usulannya langsung jadi rencana.** Mitigasi: copy eksplisit "Menunggu persetujuan ADMIN" + status badge.

## 11. Non-goals

- Tidak merancang general-purpose "approval workflow engine" reusable lintas modul — scope spesifik `RencanaPenugasan`/ABK.
- Tidak mengubah `RencanaPenugasan` entity/kontrak realisasi.
- Tidak menyentuh Sync API / transactional outbox / PII-minimization.
- Tidak menambah notifikasi/push (v1 filtered list saja).
- Tidak auto-dedup konflik proposal (v1 ADMIN lihat semua).

## 12. Acceptance criteria (setelah implementasi)

- [ ] KEPALA bisa `POST /api/v1/usulan-rencana` dengan field rencana, scoped ke subtree.
- [ ] KEPALA scope `[]` → tidak bisa mengusulkan (empty-state eksplisit).
- [ ] KEPALA tidak bisa approve/reject (AuthorizationError).
- [ ] ADMIN bisa `GET /api/v1/usulan-rencana?status=PENDING` (lihat semua pending).
- [ ] ADMIN bisa `PATCH /api/v1/usulan-rencana/[id]` approve → `RencanaPenugasan` dibuat, `UsulanRencana.status=APPROVED, rencanaId` diisi, auditLog tercatat.
- [ ] ADMIN bisa reject → `status=REJECTED, reviewerCatatan, reviewedBy` diisi, tidak ada RencanaPenugasan.
- [ ] Dua approve bersamaan → tepat satu sukses, satu ConflictError, tepat satu RencanaPenugasan.
- [ ] `RencanaPenugasan` hasil approval eligible realisasi (realisasi guard Plan 004 tetap berlaku).
- [ ] Audit trail: proposedBy, reviewedBy, reviewedAt, reviewerCatatan tercatat.
- [ ] Sync API / outbox / PII tidak berubah.
