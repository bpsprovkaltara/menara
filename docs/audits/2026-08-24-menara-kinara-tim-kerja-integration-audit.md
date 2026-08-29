# Audit Arsitektur Integrasi Tim Kerja Menara–Kinara

- **Tanggal:** 2026-08-24
- **Status:** Rekomendasi arsitektur — belum diimplementasikan
- **Cakupan:** Menara sebagai sistem manajemen SDM; Kinara sebagai sistem manajemen pekerjaan dan kinerja
- **Batas audit:** Tidak ada schema, migrasi, source code, konfigurasi, akun, atau data operasional yang diubah. Dokumen ini adalah hasil audit dan keputusan desain awal.

---

## 1. Verdict

**Rekomendasi:** jadikan Menara satu-satunya *source of truth* untuk fakta organisasi: Pegawai, Unit Kerja, Tim Kerja, keanggotaan, dan Ketua Tim. Kinara tetap menjadi *source of truth* untuk fakta pekerjaan/kinerja: periode, IKU, RK, proyek, aktivitas, bukti, penugasan, lock, dan reassignment.

Untuk setiap tim nyata berlaku relasi **satu-ke-satu**:

```text
Menara.TimKerja 1 ───────────── 1 Kinara.TimKinerja
```

Kinara tidak boleh menjadi writer kedua untuk keanggotaan organisasi. Ia menerima proyeksi dari Menara dan memakai proyeksi itu untuk menetapkan Ketua Tim Kinerja/`ATASAN`. Karena perubahan ketua harus langsung berlaku, perubahan tersebut segera mencabut hak berbasis ketua tim dari ketua lama dan memberi hak tim kepada ketua baru. Artefak pekerjaan aktif yang terdampak tidak otomatis berpindah pemilik: artefak tersebut masuk keadaan **LOCKED** dan harus diselesaikan melalui reassignment oleh ketua baru atau administrator berwenang.

**Tingkat keyakinan:** tinggi untuk pemisahan ownership dan kebutuhan projection; menengah untuk detail lock per jenis resource karena inventory resource dan workflow operasional belum diputuskan satu per satu.

---

## 2. Tujuan dan keputusan bisnis yang telah disepakati

| Topik | Keputusan |
|---|---|
| Relasi tim nyata | Satu Tim Kerja nyata selalu tepat satu Tim Kinerja Kinara; tidak ada penggabungan atau pemecahan tim. |
| Ownership organisasi | Menara menjadi pemilik data organisasi Tim Kerja dan anggota. |
| Perubahan Kinara | Kinara dapat langsung diubah mengikuti arsitektur target; kompatibilitas legacy bukan penghalang desain. |
| Login | Login Menara dan Kinara tetap terpisah untuk tahap awal. |
| Initial load | Pengisian dan rekonsiliasi awal dilakukan manual. |
| Multi-team pegawai | Pegawai dapat berada di lebih dari satu tim. |
| Perubahan ketua | Ketua baru berlaku langsung di Kinara; ketua lama langsung kehilangan akses berbasis ketua tim. |
| Pekerjaan aktif terdampak | Otomatis LOCKED, tidak otomatis selesai atau otomatis pindah owner; dapat di-reassign oleh actor berwenang. |
| Makna `ATASAN` di Kinara | Secara bisnis, `ATASAN` sama dengan Ketua Tim Kinerja/Ketua Tim, bukan konsep atasan struktural Menara yang terpisah. |

### 2.1 Arti “tidak menggabungkan/memecah”

- **Menggabungkan** berarti beberapa Tim Kerja Menara dipetakan menjadi satu Tim Kinerja Kinara. Ini tidak diizinkan.
- **Memecah** berarti satu Tim Kerja Menara dipetakan menjadi beberapa Tim Kinerja Kinara. Ini tidak diizinkan.
- Yang dapat banyak-ke-banyak adalah hubungan **Pegawai ↔ Tim Kerja**, bukan hubungan **Tim Kerja ↔ Tim Kinerja**.

---

## 3. Bukti yang diaudit

### 3.1 Menara

1. Spec Tim Kerja Menara mendefinisikan `FungsiTim`, `TimKerja`, dan `KeanggotaanTim` berperiode; `TimKerja` adalah instance konkret fungsi pada satu Unit Kerja. Lihat `menara/docs/superpowers/specs/2026-08-24-tim-kerja-design.md:44-70` dan `:98-167`.
2. Spec tersebut saat ini menyatakan satu pegawai maksimal satu tim aktif dan secara eksplisit tidak menyentuh Sync API. Lihat `menara/docs/superpowers/specs/2026-08-24-tim-kerja-design.md:74-95`, `:185-205`. Keputusan bisnis audit ini menggantikan asumsi “maksimal satu tim aktif”; model final perlu mendukung primary dan secondary membership.
3. Menara sudah memiliki Sync API pegawai dengan snapshot/cursor, incremental change, transactional outbox, dan tombstone. Aturan tersebut didokumentasikan pada `menara/AGENTS.md:117-139`.
4. Payload sync pegawai sengaja tidak mengekspos `role` dan `kinaraUserId`; ia juga tidak membawa data Tim Kerja. Lihat `menara/src/core/services/pegawai-change-log.ts:53-91`, `:109-140`.
5. `recordPegawaiChange()` harus dipanggil pada transaksi yang sama dengan mutasi pegawai, sehingga data dan changelog atomik. Lihat `menara/src/core/services/pegawai-change-log.ts:171-193`.

### 3.2 Kinara

1. Hierarki domain Kinara adalah Periode Kinerja → IKU → Tim → RK Ketua → Proyek → Kegiatan/RK Anggota → Aktivitas. Lihat `kinara/AGENTS.md:7-9`.
2. Schema Kinara telah memiliki `Tim` dengan relasi IKU, RK Ketua, periode, unit kerja, hierarchy, dan `AnggotaTim`. `AnggotaTim` hanya memakai `isKetua` serta soft delete; ia tidak memiliki tanggal efektif mulai/akhir. Lihat `kinara/prisma/schema.prisma:284-334`.
3. `Tim.unitKerjaId` dan `Tim.periodeId` masih nullable. Lihat `kinara/prisma/schema.prisma:294-307`.
4. Pembuatan tim membuat anggota ketua dan menaikkan role pegawai menjadi `ATASAN` dalam transaksi. Lihat `kinara/src/infrastructure/database/repositories/PrismaTimRepository.ts:33-76`.
5. Penambahan ketua mendemosikan ketua lain dan juga mengubah `Pegawai.role` menjadi `ATASAN`. Lihat `kinara/src/core/use-cases/tim/AddAnggotaTim.ts:34-46`.
6. Policy Kinara menganggap `ATASAN` dapat membaca IKU dan Pegawai, serta membatasi list Tim berdasarkan seluruh `unitKerjaId`, bukan relasi kepemimpinan tim tertentu. Lihat `kinara/src/application/policies/role-policy.ts:32-75`.
7. Policy resource RK Anggota sudah mengecek leadership pada tim yang terkait resource untuk akses detail/create. Lihat `kinara/src/application/policies/access-rk-anggota-policy.ts:36-73`, `:122-151`.
8. Namun list RK Anggota mengambil semua tim yang diikuti actor dan, bila actor ketua di salah satu tim, memberi akses RK dari seluruh tim tersebut. Lihat `kinara/src/application/policies/access-rk-anggota-policy.ts:163-195`.
9. Integrasi pegawai Menara di Kinara sudah menggunakan external source ID (`menaraPegawaiId`), validasi konflik ID/NIP/email, transaction per halaman, cursor, dan lease fencing. Lihat `kinara/src/infrastructure/database/repositories/PrismaMenaraSyncRepository.ts:61-115`, `:126-153`.
10. Menara integration di Kinara bersifat read-only dan secara eksplisit melarang write-back tanpa keputusan arsitektur. Lihat `kinara/AGENTS.md:197-210`.

### 3.3 Verifikasi yang telah dilakukan

Command berikut pernah dijalankan pada Kinara:

```bash
pnpm vitest run \
  tests/unit/infrastructure/repositories/prisma-menara-sync-repository.test.ts \
  tests/unit/infrastructure/menara/menara-client.test.ts \
  tests/unit/application/menara/menara-sync-service.test.ts \
  tests/unit/integrations/menara-route-contract.test.ts
```

Hasil: **4 test files passed, 20 tests passed**. Warning CJS Vite deprecation muncul, tetapi tidak memengaruhi hasil test. Test ini memverifikasi sync pegawai yang ada; belum memverifikasi sync Tim Kerja, lock workflow, atau target authorization karena belum diimplementasikan.

---

## 4. Bounded context dan ownership matrix

### 4.1 Batas tanggung jawab

```text
MENARA — Organization / HR Context
  Pegawai, status aktif, mutasi, pensiun
  Unit kerja dan hierarki
  Jabatan dan atasan struktural formal
  Fungsi Tim
  Tim Kerja nyata
  Primary/secondary membership dan Ketua Tim Kerja

                      read-only, versioned sync
                                  │
                                  ▼
KINARA — Work / Performance Context
  Tim Kinerja (1:1 dengan Tim Kerja Menara)
  Periode kinerja, IKU, RK, proyek, aktivitas, bukti
  Ketua Tim Kinerja / ATASAN sebagai proyeksi ketua Menara
  Ketua Proyek dan assignment spesifik proyek
  Lock, reassignment, histori ownership, audit kerja
```

### 4.2 Ownership matrix

| Data / keputusan | Owner | Writer yang diizinkan | Catatan |
|---|---|---|---|
| Pegawai, NIP, profil, status | Menara | Menara | Kinara menyimpan projection/read model. |
| Unit kerja dan hierarki | Menara | Menara | Kinara memakai mapping unit. |
| Atasan struktural | Menara | Menara | Berbeda dari `ATASAN` Kinara. |
| Fungsi Tim dan Tim Kerja | Menara | Menara | Tim nyata tidak dibuat ulang di Kinara. |
| Keanggotaan Tim Kerja dan Ketua Tim | Menara | Menara | Kinara tidak menyediakan edit organisasi independen. |
| Binding external pegawai | Menara ID di Kinara | Integration service | `menaraPegawaiId` canonical; NIP hanya bootstrap/deteksi konflik. |
| Tim Kinerja | Kinara, terikat 1:1 ke Menara Tim Kerja | Kinara via sync/provisioning | Tidak boleh ada team organisasi tanpa `menaraTimKerjaId`. |
| Periode, IKU, RK, proyek, aktivitas, bukti | Kinara | Kinara | Tidak dimiliki Menara. |
| Ketua Proyek / assignment proyek | Kinara | Kinara | Boleh berbeda dari ketua tim. |
| Lock dan reassignment pekerjaan | Kinara | Kinara | Dipicu antara lain oleh event Menara. |
| Login/session | Masing-masing aplikasi | Masing-masing aplikasi | Login terpisah pada fase awal. |

---

## 5. Model target

### 5.1 Menara: fakta organisasi yang temporal

Menara perlu memodelkan keanggotaan dengan waktu efektif agar pertanyaan historis dapat dijawab: “siapa anggota tim pada tanggal tertentu?” Model existing di spec sudah benar arah dasarnya, tetapi perlu revisi atas keputusan multi-team.

```text
FungsiTim
  1 ── * TimKerja
              1 ── * KeanggotaanTim
                        * ── 1 Pegawai
```

Setiap `KeanggotaanTim` minimal memiliki:

```text
id
menaraTimKerjaId
menaraPegawaiId
role: KETUA | WAKIL | ANGGOTA
membershipType: PRIMARY | SECONDARY
effectiveFrom
effectiveTo?
source/audit metadata
```

Invariant target:

1. Seorang pegawai hanya mempunyai **maksimal satu primary membership aktif**.
2. Seorang pegawai boleh memiliki nol atau lebih secondary membership aktif.
3. Sebuah Tim Kerja mempunyai tepat satu Ketua aktif, kecuali sistem mendukung keadaan draft/tim belum lengkap secara eksplisit.
4. Perubahan peran atau pindah tim adalah perubahan berperiode: tutup record lama dan buka record baru; jangan menimpa fakta masa lalu.
5. Cross-unit rule harus diputuskan eksplisit. Spec awal melarang anggota lintas satker; secondary membership/satgas lintas unit dapat membuat constraint tersebut terlalu ketat.
6. Mutasi/nonaktif tidak boleh merusak histori. Menara mempublikasikan event fakta SDM; Kinara menentukan dampak workflow pekerjaan.

### 5.2 Kinara: projection organisasi dan state pekerjaan

Pisahkan dua konsep yang kini bercampur dalam `Tim`/`AnggotaTim`:

#### A. `TimKerjaProjection`

Read model yang disinkronkan dari Menara:

```text
menaraTimKerjaId          unique, immutable binding
nama / fungsi / unit snapshot minimal
activeSourceState
sourceVersion atau sourceCursor
lastSyncedAt
```

Projection tidak diedit melalui UI organisasi Kinara.

#### B. `TimKinerja`

Representasi kinerja 1:1 dari Tim Kerja:

```text
id
menaraTimKerjaId          unique untuk team aktif yang sama
periodeId / lifecycle kinerja
status: DRAFT | ACTIVE | CLOSED
leadPegawaiId             proyeksi ketua aktif Menara
IKU, RK Ketua, Proyek, Siklus Penugasan
```

Jika Tim Kinerja lintas periode dibutuhkan, uniqueness perlu dirumuskan sebagai `(menaraTimKerjaId, periodeId)` dan semua query/policy harus selalu period-aware. Jika tim bersifat persistent lintas periode, tetap simpan snapshot atau revision per periode untuk histori. Keputusan ini perlu diambil sebelum migrasi schema karena `Tim.periodeId` saat ini nullable.

#### C. `Assignment` dan `WorkLock`

Keanggotaan organisasi bukan assignment pekerjaan. Kinara membutuhkan record khusus untuk owner/assignee resource dan state lock.

```text
WorkAssignment
- resourceType, resourceId
- pegawaiId
- role: OWNER | ASSIGNEE | PROJECT_LEAD | REVIEWER
- assignedAt, endedAt?
- assignedBy
- source: MANUAL | MENARA_DERIVED

WorkLock
- resourceType, resourceId
- reason: LEAD_CHANGED | ASSIGNEE_INACTIVE | EMPLOYEE_TRANSFERRED
- sourceSystem: MENARA
- sourceEventId              // idempotency
- lockedAt, lockedBy = SYSTEM
- previousOwnerPegawaiId?
- resolvedAt?, resolvedBy?
- resolution: REASSIGNED | CLOSED | CANCELLED
- resolutionReason?
```

`isLocked` boolean saja tidak cukup karena tidak menunjukkan alasan, sumber event, actor resolution, atau histori reassignment.

---

## 6. Aturan `ATASAN`, Ketua Tim, dan Ketua Proyek

### 6.1 Keputusan terminology

Untuk Kinara, keputusan bisnis menyatakan:

```text
Kinara.ATASAN = Ketua Tim Kinerja = proyeksi Ketua Tim Kerja Menara
```

Ini tidak berarti `ATASAN` Kinara sama dengan atasan struktural formal Menara. Atasan struktural tetap fakta HR di Menara; `ATASAN` Kinara adalah hak leadership dalam scope Tim Kinerja.

Ketua Proyek tetap entitas assignment terpisah:

```text
Ketua Tim Kinerja dapat menjadi Ketua Proyek,
tetapi Ketua Proyek boleh merupakan pegawai lain bila ditugaskan demikian.
```

### 6.2 Konsekuensi policy

1. Hak `ATASAN` tidak boleh dianggap hak global lintas seluruh unit kerja hanya karena actor memimpin satu tim.
2. Akses harus dievaluasi terhadap resource dan `timKinerjaId` yang terkait:

```text
isCurrentTeamLead(pegawaiId, timKinerjaId)
```

3. Bila role `Pegawai.role = ATASAN` masih dipertahankan sementara untuk kompatibilitas UI/API, ia harus menjadi derived/cache indicator, bukan sumber final authorization.
4. Penambahan/penghapusan ketua harus menghitung ulang role tersebut secara aman. Jangan hanya menaikkan role saat menjadi ketua; harus ada revocation ketika tidak lagi memimpin tim mana pun.
5. Policy `getScopedTimFilters()` saat ini membatasi `ATASAN` berdasarkan unit (`role-policy.ts:61-75`). Ini perlu ditinjau. Jika tujuan bisnisnya hanya akses ke tim yang dipimpin, filter unit terlalu luas.

---

## 7. Lifecycle perubahan ketua dan lock workflow

### 7.1 Policy final: hybrid immediate leadership + explicit reassignment

```text
Menara mengubah Ketua Tim Kerja
        │
        ▼
Event/projection diterapkan di Kinara
        │
        ├─ ketua baru langsung menjadi Ketua Tim Kinerja / ATASAN
        ├─ ketua lama langsung kehilangan akses berbasis Ketua Tim
        ├─ pekerjaan baru memakai ketua baru
        └─ resource aktif yang ownership/approval-nya terdampak:
             LOCKED → wajib resolution/reassignment
```

### 7.2 Perilaku resource

| Jenis resource | Saat ketua berubah | Perilaku target |
|---|---|---|
| Closed/finalized | Tidak diubah | Histori immutable. |
| Draft tanpa owner/approval lama | Boleh mengikuti ketua baru | Update lead context sesuai policy. |
| Proyek/RK/aktivitas aktif yang owner atau approver-nya ketua lama | Lock | Tidak dapat diedit/ditutup biasa sampai resolution. |
| Resource dengan owner proyek yang berbeda | Tidak otomatis harus lock | Lock hanya bila policy resource memang bergantung pada ketua lama; perlu inventory detail. |
| Pekerjaan baru | Ketua baru berlaku langsung | Authorization memakai leadership baru. |

### 7.3 Hak actor pada item locked

| Actor | Hak pada item locked |
|---|---|
| Ketua lama | Tidak memiliki akses berbasis leadership lagi. |
| Ketua baru | Boleh melihat dan melakukan resolution sesuai scope tim; tidak otomatis bebas mengedit konten sebelum lock selesai. |
| PPK / ADMIN_HR | Dapat resolve sesuai policy administratif. |
| Assignee lama | Tidak boleh meneruskan edit jika lock mencabut assignment/eligibility; histori tetap tersimpan. |
| Assignee baru | Dapat bekerja setelah reassignment berhasil. |

### 7.4 Reassignment

Reassignment harus:

1. Menjadi aksi eksplisit dan authorized; tidak otomatis memindahkan semua pekerjaan ke ketua baru.
2. Membuat audit record: owner lama, owner baru, actor, waktu, alasan, resource, dan source event Menara.
3. Bersifat idempotent untuk event source yang sama.
4. Tidak mengubah contributor/owner historis pada artefak yang sudah closed.
5. Membuka kembali resource hanya sesuai lifecycle domain, bukan dengan bypass status secara umum.

---

## 8. Kontrak sinkronisasi Tim Kerja

### 8.1 Jangan memasukkan tim ke payload pegawai

`PegawaiSyncPayload` saat ini memiliki boundary data-minimization yang eksplisit dan tidak membawa tim. Menyisipkan array membership ke setiap pegawai akan:

- mencampurkan aggregate pegawai dan tim;
- membesarkan payload serta memperbanyak fan-out update;
- membuat perubahan kontrak PII/authorization lebih sulit direview;
- memperumit cursor dan tombstone.

Buat resource sync terpisah, misalnya:

```text
GET /api/sync/v1/tim-kerja/snapshot
GET /api/sync/v1/tim-kerja/changes?since=<cursor>
```

### 8.2 Event minimal

```text
TEAM_CREATED
TEAM_UPDATED
TEAM_DEACTIVATED
MEMBERSHIP_STARTED
MEMBERSHIP_ENDED
MEMBERSHIP_ROLE_CHANGED
TEAM_LEAD_CHANGED
```

Payload minimum:

```text
eventId / cursor
occurredAt
effectiveAt
sourceVersion
team: { id, unitKerjaId, fungsiTimId, name, active }
membership?: { id, pegawaiId, role, membershipType, effectiveFrom, effectiveTo }
tombstone/deactivation bila relevan
```

Aturan kontrak:

1. `menaraTimKerjaId` dan `menaraPegawaiId` adalah identifier stabil lintas aplikasi.
2. Snapshot dan changes memakai cursor independen dari pegawai sync.
3. Konsumen melakukan upsert idempoten, commit transaction lokal, lalu advance cursor.
4. Event duplicate tidak boleh membuat membership/lock duplicate.
5. HTTP call ke Menara tidak berada dalam transaction database Kinara.
6. API key untuk tim harus memiliki scope terpisah, misalnya `tim-kerja:read`; jangan memperluas scope `pegawai:read` tanpa review.
7. Jangan menulis payload atau credential lengkap ke log.

### 8.3 Urutan dependency

```text
1. Unit Kerja Menara sudah dipetakan di Kinara
2. Pegawai Menara sudah terikat ke Kinara via menaraPegawaiId
3. TimKerja projection disinkronkan
4. Membership/leadership projection diterapkan
5. Policy authorization menggunakan projection terbaru
6. Lock/reassignment dibuat jika event memengaruhi resource aktif
```

Jika precondition 1 atau 2 tidak terpenuhi, consumer harus menandai conflict/retryable failure dan tidak membuat projection anonim berdasarkan NIP/email secara diam-diam.

---

## 9. Temuan audit

### High — dual ownership membership akan menghasilkan data drift

**Evidence:** Menara spec memodelkan Tim Kerja sebagai fakta HR temporal; Kinara sudah memiliki `AnggotaTim` yang dapat diubah lokal (`menara/...tim-kerja-design.md:44-70`; `kinara/prisma/schema.prisma:284-334`).

**Impact:** anggota/ketua dapat berbeda antara aplikasi, dan policy Kinara dapat memberikan akses berdasarkan data organisasi stale atau salah.

**Recommendation:** Menara menjadi writer tunggal membership organisasi. Kinara hanya projection dan assignment kerja terpisah.

**Verification signal:** tidak ada route/UI Kinara yang dapat membuat/menghapus/menetapkan ketua organisasi setelah Menara sync aktif; semua Tim Kinerja memiliki binding unik ke `menaraTimKerjaId`.

### High — leadership dimutasi menjadi role global `ATASAN`

**Evidence:** `PrismaTimRepository.create()` mengubah `pegawai.role` menjadi `ATASAN` (`kinara/src/infrastructure/database/repositories/PrismaTimRepository.ts:68-71`); `AddAnggotaTim` melakukan hal serupa (`kinara/src/core/use-cases/tim/AddAnggotaTim.ts:34-44`).

**Impact:** role dapat bertahan setelah leadership berakhir atau memberi scope lebih luas daripada satu tim. Ini terutama berisiko karena policy `ATASAN` saat ini memiliki akses berbasis unit.

**Recommendation:** leadership menjadi relation/policy per `timKinerjaId`; `ATASAN` legacy, jika tetap ada, harus calculated/revoked dari leadership aktif.

**Verification signal:** test membuktikan mantan ketua tidak memiliki akses team-lead, dan pegawai yang tidak lagi memimpin tim mana pun tidak lagi teridentifikasi sebagai `ATASAN` derived.

### High — policy list RK Anggota berpotensi over-authorize

**Evidence:** `listAccessibleRKAnggotaIds()` mengumpulkan semua `timIds` yang diikuti actor dan memakai seluruh daftar itu ketika actor ketua pada setidaknya satu tim (`kinara/src/application/policies/access-rk-anggota-policy.ts:163-195`).

**Failure scenario:** A adalah ketua Tim A dan anggota biasa Tim B. Query saat ini dapat memberi A daftar RK anggota dari Tim B karena `isKetuaAnyTim` true dan filter memakai semua `timIds`.

**Recommendation:** bentuk `leadTimIds` dan `memberTimIds` secara terpisah. Akses leadership hanya memakai `leadTimIds`; akses sebagai anggota biasa hanya memakai assignment/membership dirinya.

**Verification signal:** test negatif: ketua Tim A yang anggota biasa Tim B tidak dapat melihat RK anggota lain pada Tim B.

### Medium — lifecycle Tim Kinara tidak cukup eksplisit untuk mapping organisasi 1:1

**Evidence:** `Tim.periodeId` dan `unitKerjaId` nullable (`kinara/prisma/schema.prisma:294-307`) dan CreateTim tidak menerima field tersebut (`kinara/src/core/use-cases/tim/CreateTim.ts:13-55`).

**Impact:** tidak jelas apakah satu Tim Kinerja persistent lintas periode atau dibuat per periode; constraint 1:1 dan snapshot historis bisa salah diterapkan.

**Recommendation:** putuskan model lifecycle sebelum migrasi: persistent team + period snapshots, atau instance per `(menaraTimKerjaId, periodeId)`. Terapkan constraint database sesuai keputusan.

**Verification signal:** migration/contract test membuktikan tidak bisa ada mapping aktif ambigu antara Tim Kerja Menara dan Tim Kinerja Kinara.

### Medium — membership Kinara belum merekam effective dating

**Evidence:** `AnggotaTim` hanya memiliki timestamps teknis dan `deletedAt`, tanpa `effectiveFrom/effectiveTo` (`kinara/prisma/schema.prisma:317-334`).

**Impact:** histori “siapa anggota pada tanggal kerja tertentu” tidak dapat direkonstruksi reliably dan perubahan source dapat mengubah interpretasi artefak lama.

**Recommendation:** gunakan membership history di Menara sebagai fakta organisasi dan gunakan assignment/snapshot periodik Kinara untuk histori kerja.

**Verification signal:** resource closed masih bisa menunjukkan assignee/lead saat saat kerja dilakukan, meskipun membership source telah berubah.

### Medium — spec Menara awal bertentangan dengan multi-team requirement

**Evidence:** spec menetapkan “pegawai maksimal satu tim aktif” (`menara/docs/superpowers/specs/2026-08-24-tim-kerja-design.md:74-86`) sedangkan keputusan bisnis menyatakan pegawai dapat berada lebih dari satu tim.

**Impact:** partial unique index spec awal akan menolak kebutuhan satgas/secondary team yang valid.

**Recommendation:** revisi spec sebelum implementasi: satu `PRIMARY` aktif maksimum, nol/lebih `SECONDARY` aktif; tentukan apakah secondary boleh lintas unit.

**Verification signal:** database/use-case test menerima secondary membership valid tetapi menolak dua primary membership aktif.

### Medium — lock policy perlu dibatasi per resource

**Evidence:** keputusan bisnis menetapkan lock + reassignment, tetapi belum ada inventory resource dan current state transition yang lengkap dalam scope audit.

**Impact:** hard-lock semua artefak ketika ketua berubah dapat membuat backlog dan menghentikan operasi secara berlebihan.

**Recommendation:** buat matrix resource: trigger, lock/no-lock, actor resolver, allowed resolution, notification, SLA. Mulai dari Proyek, RK Ketua, RK Anggota, Aktivitas, dan penugasan yang benar-benar punya ownership.

**Verification signal:** integration test membuktikan event ketua hanya melock resource yang didefinisikan, tidak item closed dan tidak resource unrelated.

---

## 10. Roadmap implementasi

### Phase 0 — ADR dan discovery operasional

**Tujuan:** mengunci policy sebelum mengubah schema atau akses.

1. Revisi spec Menara untuk primary/secondary membership, effective dates, cross-unit policy, dan leadership semantics.
2. Buat ADR gabungan untuk ownership matrix, 1:1 mapping, sync boundary, dan terminology `ATASAN` Kinara.
3. Inventaris resource Kinara yang memiliki owner/assignee/approval dan tentukan matrix lock.
4. Tentukan lifecycle Tim Kinerja terhadap Periode Kinerja.
5. Tetapkan RACI: siapa mengubah Tim Kerja Menara, siapa menjalankan manual sync, siapa menangani mismatch, siapa resolve lock.

**Done when:** ADR disetujui; tidak ada ambiguity tentang unique constraint dan lock policy sebelum migration dirancang.

### Phase 1 — Menara Tim Kerja

**Tujuan:** membangun sumber data organisasi tanpa mengubah Kinara lebih dulu.

1. Implement FungsiTim, TimKerja, KeanggotaanTim berperiode di Menara.
2. Terapkan primary/secondary membership, bukan unique global satu tim aktif.
3. Audit log semua mutasi membership/leadership dalam transaksi sama.
4. Tambahkan read model/report anomali; jangan auto-fix data HR.
5. Input data awal manual dan validasi beberapa unit kerja nyata.

**Done when:** data organisasi dapat menjawab tim dan membership pada tanggal tertentu; sample data operasional terverifikasi.

### Phase 2 — Sync contract dan projection

**Tujuan:** Kinara dapat mengonsumsi organisasi tanpa dual write.

1. Tambahkan transactional outbox khusus Tim Kerja di Menara, terpisah dari Pegawai change log.
2. Tambahkan snapshot dan changes API tim dengan scope API key sendiri.
3. Implement Menara client/service/repository Kinara mengikuti discipline existing: lease/fencing, idempotency, cursor after local commit, explicit conflict report.
4. Tambahkan `TimKerjaProjection` dan identity mapping `menaraTimKerjaId` di Kinara.
5. Sediakan manual sync/runbook, status last success, cursor, stale indicator, error/mismatch count.

**Done when:** initial sync manual dapat diulang aman, perubahan duplicate idempoten, dan mismatch tidak diperbaiki otomatis.

### Phase 3 — Refactor Tim Kinerja dan authorization

**Tujuan:** menghapus ownership tim lokal yang ambigu.

1. Tambahkan binding unik `menaraTimKerjaId` ke Tim Kinerja.
2. Provision/update Tim Kinerja hanya dari projection Menara untuk data organisasi.
3. Pisahkan membership organisasi dari project assignment.
4. Hapus side effect langsung “ketua → global role ATASAN”; ganti dengan leadership relation/policy.
5. Perbaiki policy list yang memakai `isKetuaAnyTim` agar scope leadership per-team.
6. Tambahkan policy tests untuk admin, ketua aktif, mantan ketua, anggota biasa, anggota secondary, dan pegawai nonaktif.

**Done when:** ketua lama tidak punya access setelah leadership source berubah; ketua hanya mengakses tim yang dipimpinnya; tidak ada mapping team tanpa Menara ID.

### Phase 4 — Lock dan reassignment

**Tujuan:** memastikan perubahan organisasi tidak merusak pekerjaan aktif maupun histori.

1. Implement WorkLock/lock reason/audit trail.
2. Handle `TEAM_LEAD_CHANGED`, `MEMBERSHIP_ENDED`, pegawai nonaktif, dan mutasi sesuai matrix resource.
3. Implement UI/API resolution: reassign, close, cancel jika lifecycle mengizinkan.
4. Tambahkan notification/backlog untuk ketua baru dan admin.
5. Buat reconciliation job/report untuk stale sync dan unresolved locks.

**Done when:** event leadership dapat diputar ulang tanpa duplicate lock; resource aktif terkait locked; closed resource tidak berubah; reassignment tercatat lengkap.

### Explicit non-goals tahap awal

- Single Sign-On atau shared session.
- Shared database atau cross-database foreign key.
- Write-back dari Kinara ke Menara.
- Otomasi initial data load tanpa validasi manual.
- Penghapusan histori resource setelah pegawai mutasi/nonaktif.
- Pemberian akses global unit hanya karena actor memimpin satu tim.

---

## 11. Kriteria penerimaan dan test strategy

### 11.1 Menara

- Unit test entity/use case primary dan secondary membership.
- Negative test dua primary active membership dan lebih dari satu ketua active per tim.
- Test perubahan effective date tidak menghasilkan overlap salah.
- Test outbox, cursor, tombstone, dan idempotent snapshot/change contract.
- Contract test payload minim dan authorization scope API.

### 11.2 Kinara

- Unit test Menara client/service/repository untuk team projection, cursor, duplicate event, dependency conflict, dan retry behavior.
- Policy test per-resource:
  - ketua aktif boleh sesuai scope tim;
  - ketua lama tidak boleh setelah event diterapkan;
  - ketua Tim A tidak bisa melihat anggota Tim B bila hanya member biasa di B;
  - secondary member tidak menerima hak ketua;
  - PPK/ADMIN_HR mengikuti bypass yang eksplisit.
- Integration test `TEAM_LEAD_CHANGED`:
  - leadership projection berubah;
  - akses ketua lama dicabut;
  - resource active relevant mendapat satu lock idempoten;
  - resource closed tidak berubah;
  - resolution reassignment membuka hak assignee baru dan menyimpan audit trail.
- Test concurrency/transaction: tidak advance cursor bila halaman projection gagal; tidak menahan transaction selama HTTP call upstream.

---

## 12. Pre-mortem

| Kegagalan enam bulan ke depan | Early warning | Mitigasi |
|---|---|---|
| Membership tetap diedit di dua aplikasi | Mismatch tim/ketua bertambah pada reconciliation report | Menara-only writer, nonaktifkan edit organisasi Kinara setelah cutover. |
| Ketua lama masih punya akses | Audit access menunjukkan action setelah tanggal pergantian | Policy selalu membaca leadership projection saat request; test revocation. |
| Ketua baru otomatis mengambil semua pekerjaan tanpa review | Perubahan ownership massal tanpa audit actor | Lock dulu, reassignment eksplisit. |
| Lock terlalu luas dan menghambat kerja | Backlog locked meningkat setelah mutasi rutin | Resource matrix dan batasi trigger pada ownership/approval yang relevan. |
| Role `ATASAN` over-authorize unit | Ketua satu tim dapat melihat data tim lain satu unit | Authorization resource-level memakai `leadTimIds`, bukan unit/role global saja. |
| Identifier pegawai salah sambung | NIP/email conflict dan duplicate local Pegawai | `menaraPegawaiId` canonical, NIP hanya adoption/conflict detector. |
| Sync silent failure | Cursor/last success stale tanpa tindakan | Dashboard sync, alert staleness, runbook manual snapshot/reconciliation. |
| Multi-team mematahkan constraint spec awal | Valid satgas tidak bisa diinput atau dipaksa sebagai primary | Primary vs secondary membership eksplisit sebelum migration. |

---

## 13. Open questions yang sengaja belum diputuskan

1. Apakah secondary membership boleh lintas Unit Kerja, atau hanya dalam subtree unit? Ini menentukan validasi Menara dan scope policy.
2. Apakah Tim Kinerja persistent lintas periode dengan snapshot, atau instance per periode? Ini menentukan unique key `menaraTimKerjaId` vs `(menaraTimKerjaId, periodeId)`.
3. Resource mana saja yang benar-benar harus lock saat ketua berubah: Proyek, RK Ketua, RK Anggota, Aktivitas, Laporan Bulanan, Siklus Penugasan, atau subset?
4. Apakah Ketua Proyek yang bukan Ketua Tim dapat resolve lock proyeknya sendiri, atau hanya ketua baru/admin?
5. Apa SLA manual sync pada tahap awal dan siapa operator/RACI-nya?
6. Bagaimana user account Kinara untuk pegawai baru diaktifkan, mengingat current sync dapat membuat user lokal nonaktif (`PrismaMenaraSyncRepository.ts:110-114`)?
7. Kapan SSO/IdP dipertimbangkan? Ini tidak diperlukan untuk ownership sync tahap awal.

---

## 14. Handoff brief untuk implementer

### Objective

Implement integrasi organisasi Tim Kerja dari Menara ke Kinara tanpa dual-write, sambil menjadikan Ketua Tim Kinerja/`ATASAN` sebagai proyeksi leadership Menara dan menjaga pekerjaan aktif lewat lock–reassign workflow.

### Non-goals

Tidak membuat SSO, tidak shared database, tidak write-back Kinara → Menara, tidak otomatis mengubah/menyelesaikan pekerjaan aktif tanpa audit, dan tidak refactor area lain di luar team/authorization/sync yang terdampak.

### Constraints

- Menara core tidak bergantung pada Prisma/HTTP/Next.js; use case memakai `Result`.
- Menara tim sync harus mengikuti transactional outbox dan data minimization.
- Kinara core tidak mengimpor Next.js/Prisma; wiring hanya melalui `src/application/composition/`.
- Kinara sync tidak menahan transaction selama network request.
- Authorization harus server-side, resource-level, dan tidak mengandalkan UI hiding.
- Jangan menghapus atau menimpa existing working-tree changes.

### Acceptance criteria

1. Tepat satu mapping aktif TimKerja Menara ↔ TimKinerja Kinara sesuai lifecycle yang telah diputuskan.
2. Menara adalah satu-satunya writer membership organisasi.
3. Pergantian ketua sinkron secara idempoten; ketua lama kehilangan hak team-lead dan ketua baru mendapat hak sesuai scope.
4. Resource aktif yang memang terdampak mendapatkan lock ter-audit; resource closed tidak berubah.
5. Reassignment merupakan aksi authorized, auditable, dan tidak mengubah histori owner lama.
6. Akses ketua terbatas pada `leadTimIds` yang benar, bukan seluruh tim/unit yang diikuti.
7. Test unit/integration/contract memenuhi skenario positif dan negatif di bagian 11.

---

## 15. Rujukan kode utama

- Menara Tim Kerja spec: `menara/docs/superpowers/specs/2026-08-24-tim-kerja-design.md`
- Menara Sync / outbox: `menara/src/core/services/pegawai-change-log.ts`
- Menara Sync routes: `menara/src/app/api/sync/v1/pegawai/snapshot/route.ts`, `menara/src/app/api/sync/v1/pegawai/changes/route.ts`
- Kinara team schema: `kinara/prisma/schema.prisma`
- Kinara team repository: `kinara/src/infrastructure/database/repositories/PrismaTimRepository.ts`
- Kinara team use cases: `kinara/src/core/use-cases/tim/`
- Kinara role policy: `kinara/src/application/policies/role-policy.ts`
- Kinara team membership policy: `kinara/src/application/policies/team-membership.ts`
- Kinara access policies: `kinara/src/application/policies/access-*-policy.ts`
- Kinara Menara sync: `kinara/src/application/services/menara-sync-service.ts`, `kinara/src/infrastructure/menara/menara-client.ts`, `kinara/src/infrastructure/database/repositories/PrismaMenaraSyncRepository.ts`

---

## 16. Ringkasan keputusan arsitektur

```text
Menara owns organization.
Kinara owns work.

One real team = one performance team.

Menara leadership change:
  immediately changes Kinara team leadership access,
  immediately revokes former-lead team access,
  locks affected active work,
  requires explicit reassignment or approved resolution.

No shared database.
No two-way team membership editing.
No automatic silent ownership transfer.
No global authorization from a team-lead label alone.
```
