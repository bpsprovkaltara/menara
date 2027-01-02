# Spec: Surat Tugas Requests

- **Date:** 2026-12-05.
- **Status:** proposal, first draft. Settled with the product owner in a design interview on 2026-12-04. Not reviewed.
- **Parent contract:** `docs/layanan-kepegawaian.md` §6 and §13. **Parent specs:** `layanan-konsultasi-spec.md` (ticket model, routes) and `layanan-lampiran-spec.md` (`TiketLampiran`).
- **Release:** its own release after R2, independent of R3 (`NOMOR_SK`). The surat tugas number comes from the buku surat dinas that Kearsipan keeps outside Menara (contract §11), not from the R3 buku nomor SK.

## 1. Goal

Today SDM types every surat tugas by hand from a Word file. With this feature:

1. Any pegawai opens a **Surat Tugas** request. The request lists the people being assigned: pegawai picked from Menara, and mitra imported from the mitra management export or typed by hand.
2. The SDM petugas checks the request, enters the nomor and tanggal, and downloads a ready-to-sign **DOCX** built from the official template.
3. SDM takes the DOCX out of Menara and handles the rest there: any edits in Word, signing with TTE in SRIKANDI, or printing for a wet signature. Menara's output is the DOCX only. Menara never converts it to PDF.
4. SDM uploads the signed PDF to the ticket, which closes it as granted.
5. Throughout, the requester sees which stage the ticket is in.

## 2. Scope

**In:**
- the new `JenisPermintaan.SURAT_TUGAS`;
- the generic `DIPROSES` status for all PERMINTAAN tickets;
- importing mitra from the xlsx export;
- generating the DOCX;
- uploading the final signed letter;
- the progress tracker.

**Out:**
- Surat tugas that need an SPD or a travel budget. They stay in Selindo.
- Pusat decrees (formats H.1, H.2, H.7). BPS RI issues them, not the satker.
- SK Tim Kerja. It is the next jenis and will read Menara's copy of the Kinara teams (ADR 0018), so it needs its own decision.
- Any PDF conversion. Menara produces the DOCX; converting, signing and printing are SDM's work outside Menara.
- A draft preview for the requester.
- Access or notifications for the people being assigned. The requester shares the final PDF with them.
- Allocating or counting numbers.
- TTE.
- An admin screen for editing templates.

## 3. Stages

| Stage the requester sees | `Tiket.status` | Extra condition | Who moves it forward |
|---|---|---|---|
| Diajukan | `TERBUKA` | n/a | Requester submits |
| Diproses | `DIPROSES` | `siapTtdPada IS NULL` | Petugas presses **Proses** |
| Siap ditandatangani | `DIPROSES` | `siapTtdPada IS NOT NULL` | Petugas presses **Siapkan untuk tanda tangan** |
| Selesai | `DIKABULKAN` | final PDF attached | Petugas uses **Unggah naskah final** |
| Ditolak | `DITOLAK` | note required | Petugas, from TERBUKA or DIPROSES |
| Dibatalkan | `DIBATALKAN` | n/a | Requester, from TERBUKA only |

The stage is derived from the data, so nothing stores it separately. The ticket detail page shows it with a stepper, adapting `src/presentation/components/app/form-stepper.tsx`.

## 4. Generic status `DIPROSES`

`DIPROSES` applies to **every PERMINTAAN jenis**: `PERUBAHAN_DATA`, `SALINAN_SK`, `SURAT_TUGAS`, and the future `NOMOR_SK`. KONSULTASI does not use it.

**Transitions.** `src/core/services/tiket-transisi.ts`:
- Add `"DIPROSES"` to `StatusTiket`. It is not in `STATUS_AKHIR`.
- Add a `dari` (from-status) field to `BarisTransisi`. The current comment "Dari selalu TERBUKA" no longer holds.
- New rows:
  - `TERBUKA → DIPROSES`: PENJAWAB, no note.
  - Every existing PENJAWAB final transition is allowed from `TERBUKA` **or** `DIPROSES`.
  - `DIBATALKAN` by PEMILIK is allowed from `TERBUKA` only. This keeps the contract's "cancel only while waiting" rule.
  - `DIPROSES → TERBUKA` is not allowed.
- `SURAT_TUGAS → DIKABULKAN` is **not** reachable through the generic status route. Only the final-upload action (§8.5) can grant it. The `SURAT_TUGAS` rows simply have no `DIKABULKAN` entry, so the generic route rejects it as `TIDAK_TERDAFTAR`; no flag like `lampiranPetugasWajib` is needed.

**"Open" is no longer only `TERBUKA`.** One shared constant `STATUS_AKTIF = ["TERBUKA", "DIPROSES"]`, defined in `src/core/services/tiket-transisi.ts` (core cannot import `src/shared`) and re-exported from `src/shared/constants/layanan.ts`. Replace every `=== "TERBUKA"` check that means "open". There are 31 of them in 11 files, including:
- `PrismaTiketStore`: the guarded update (`WHERE status = 'TERBUKA'` becomes `status = statusLama` for status changes, so a stale cancel cannot pass after Diproses, and `status IN (…)` for replies), the open/closed list filter, and the raw SQL for the waiting count;
- `KelompokTiket`;
- whether a reply is allowed on `/layanan/[id]`;
- the Terbuka/Ditutup tabs on `/layanan` and `/layanan/antrean`;
- `aksi-status.tsx`;
- the status badge (`DIPROSES: { label: "Diproses", variant: … }`).

`BukaPermintaanDariKonsultasi` and `GetTiket` check KONSULTASI tickets, so they stay `TERBUKA`.

**Migration.** `ALTER TYPE "StatusTiket" ADD VALUE 'DIPROSES'`, in its own migration so no other statement in the same transaction uses the new value.

## 5. Data model

```prisma
enum JenisPermintaan {
  PERUBAHAN_DATA
  SALINAN_SK
  SURAT_TUGAS
}

enum JenisPenerimaSuratTugas {
  PEGAWAI
  MITRA
}

/// 1:1 with Tiket (jenisPermintaan = SURAT_TUGAS).
model SuratTugas {
  tiketId                String    @id @map("tiket_id")
  // Filled by the requester; the petugas may edit them while DIPROSES and not locked.
  kegiatan               String    @db.VarChar(300)
  lokasi                 String    @db.VarChar(300)
  tanggalMulai           DateTime  @map("tanggal_mulai") @db.Date
  tanggalSelesai         DateTime  @map("tanggal_selesai") @db.Date
  untuk                  String    @db.VarChar(2000)
  rujukanPengirim        String?   @map("rujukan_pengirim") @db.VarChar(300)
  rujukanNomor           String?   @map("rujukan_nomor") @db.VarChar(150)
  rujukanTanggal         DateTime? @map("rujukan_tanggal") @db.Date
  // Copied from the template defaults at creation, so a later default change does not alter open tickets.
  menimbang              String    @db.VarChar(2000)
  mengingat              String[]
  // Filled by the petugas.
  nomor                  String?   @db.VarChar(100)
  tanggalSurat           DateTime? @map("tanggal_surat") @db.Date
  penandatanganPegawaiId String?   @map("penandatangan_pegawai_id")
  penandatanganSebutan   String?   @map("penandatangan_sebutan") @db.VarChar(10) // null | "Plh." | "Plt."
  /// Signer name at lock time, so a later change of kepala does not alter a signed letter.
  penandatanganNama      String?   @map("penandatangan_nama") @db.VarChar(200)
  siapTtdPada            DateTime? @map("siap_ttd_pada")
  createdAt              DateTime  @default(now()) @map("created_at")
  updatedAt              DateTime  @updatedAt @map("updated_at")

  tiket         Tiket                @relation(fields: [tiketId], references: [id], onDelete: Restrict)
  penandatangan Pegawai?             @relation(fields: [penandatanganPegawaiId], references: [id], onDelete: Restrict)
  penerima      SuratTugasPenerima[]

  @@map("surat_tugas")
}

/// The people being assigned, in letter order. Pegawai rows are re-snapshotted at lock time (§8.3).
model SuratTugasPenerima {
  id              String                  @id @default(uuid())
  tiketId         String                  @map("tiket_id")
  urutan          Int
  jenis           JenisPenerimaSuratTugas
  pegawaiId       String?                 @map("pegawai_id")
  nama            String                  @db.VarChar(200) // with gelar, as in Pegawai.namaLengkap
  nomorInduk      String?                 @map("nomor_induk") @db.VarChar(30) // NIP or SOBAT ID
  golongan        String?                 @db.VarChar(10) // pegawai only, e.g. "III/d"
  jabatan         String                  @db.VarChar(300) // pegawai: jabatan + unit; mitra: Posisi

  suratTugas SuratTugas @relation(fields: [tiketId], references: [tiketId], onDelete: Cascade)
  pegawai    Pegawai?   @relation(fields: [pegawaiId], references: [id], onDelete: Restrict)

  @@unique([tiketId, urutan])
  @@index([pegawaiId])
  @@map("surat_tugas_penerima")
}
```

Additional rules:
- `UnitKerja.kotaPenetapan String? @map("kota_penetapan") @db.VarChar(100)`. An admin sets it once per satker in the existing unit kerja form (for example "Tanjung Selor"). Locking (§8.3) fails with `KOTA_PENETAPAN_KOSONG` while it is empty.
- The same pegawai appears at most once per ticket. The same mitra appears at most once per ticket, keyed by SOBAT ID when there is one. The use case enforces both.
- A ticket has between 1 and **100** people.
- Tickets are never deleted (contract), so `onDelete: Restrict` on `Tiket` matches the existing models.

## 6. Requester: create and edit

The `/layanan/baru` page gets a **Surat Tugas** option. Form fields:

| Field | Rule |
|---|---|
| Kegiatan | Required, ≤ 300 |
| Lokasi | Required, ≤ 300 |
| Tanggal mulai / selesai | Required, end date ≥ start date |
| Untuk | Pre-filled from the three fields above, for example "Sebagai peserta {kegiatan} yang diselenggarakan di {lokasi} tanggal {tanggal}". Editable, required, ≤ 2000 |
| Rujukan (optional) | Sender, nomor and tanggal of the invitation. Either all three or none |
| Invitation file (optional) | An existing lampiran on the opening message (PDF/JPEG/PNG, 5 MB, ≤ 3) |
| Pegawai | Search any active pegawai in any Kaltara satker. Reuse the pegawai search from Tim Kerja (`PegawaiSearchOption`) |
| Mitra | Import from xlsx (§7) and/or type by hand: nama (required), posisi (required), SOBAT ID (optional, digits only) |

Other rules:
- `judul` is generated: `"Surat tugas: " + kegiatan`, cut to 150 characters.
- `uraian` (the first message) is optional for this jenis.
- One shared Zod schema validates both the form and the route.
- The owner may edit every field while the ticket is `TERBUKA`. The route is `PATCH /api/v1/layanan/tiket/[id]/surat-tugas`. Each edit adds a PESAN entry with fixed text ("Data surat tugas diperbarui"), so the petugas can see that something changed.
- Who may create a ticket is unchanged: the existing `gerbang-layanan` gate. The issuing satker is the ticket's `satkerId`.

## 7. Mitra import

`POST /api/v1/layanan/surat-tugas/mitra/pratinjau` (multipart, one file) returns the parsed rows. **It stores nothing.**

- **Guard:** the same as creating a PERMINTAAN.
- **File:** `.xls` or `.xlsx`, checked with the existing `IMPORT_EXTENSIONS` and `MAX_IMPORT_FILE_SIZE` (`src/app/api/v1/import/_shared.ts`). Parse with `@e965/xlsx`, as the ABK and PAK parsers do.
- **Header:** find the row that contains `Nama Lengkap`, `Posisi`, `SOBAT ID` and `Status Seleksi`, matched after trimming and ignoring case. If any of them is missing, return 400 `HEADER_MITRA_TIDAK_DIKENALI`.
- **Rows:** keep a row only if `Status Seleksi` is "Diterima" and `Nama Lengkap` is not empty. Remove duplicate SOBAT IDs, keeping the first. Cap at 500 rows.
- **Response:** `{ rows: [{ nama, posisi, sobatId }], dilewati: number }` inside the usual `{ success, data }` envelope; `sobatId` is `null` when the cell is empty. **No other column ever leaves the parser.** The export also contains address, phone, email, birth date and NIK status.
- **Logging:** never log the file name, the cells, or the rows.

**Built as (#97).** The reader is `src/infrastructure/layanan/parse-mitra-workbook.ts`, run by `PratinjauMitraSuratTugas` (the account must be linked to a pegawai, otherwise 403, as for creating a Permintaan; the gerbang is not evaluated because nothing is created). The first sheet that holds the four headers is used. A kept row must also pass `mitraSchema`, the same schema as manual entry (non-empty posisi, SOBAT ID digits only, length limits); a row that fails counts in `dilewati` instead of reaching the form and then failing on submit. `dilewati` counts every data row that is not offered (not "Diterima", fails `mitraSchema`, duplicate SOBAT ID, or beyond 500); rows with every cell empty are not counted. A broken archive returns 400 `BERKAS_TIDAK_DAPAT_DIBACA` without the library's message. In the form (`impor-mitra.tsx`, inside "Yang ditugaskan"), rows whose SOBAT ID is already in the list are not offered again, selection is limited to the room left under 100 recipients, and the chosen rows become ordinary MITRA entries.

The requester ticks the rows to include. The chosen rows are sent with the create or edit payload and validated again like manual entries.

## 8. Petugas actions on `/layanan/[id]`

### 8.1 Proses
A **Proses** button appears while the ticket is `TERBUKA`. It moves the ticket to `DIPROSES` through the generic status route, which adds a PERUBAHAN_STATUS entry.

### 8.2 Edit
While the ticket is `DIPROSES` and not locked, the PENJAWAB can edit every field in §5, including the people, Menimbang and Mengingat, plus nomor, tanggal surat and the signer.

The signer defaults to `UnitKerja.kepalaId` of the ticket's satker. The petugas may pick another active pegawai and set the sebutan to "Plh." or "Plt.".

### 8.3 Siapkan untuk tanda tangan (lock)
This requires `nomor`, `tanggalSurat`, a signer, and the satker's `kotaPenetapan`. In one transaction it:
- copies each pegawai's `namaLengkap`, `nip`, golongan, jabatan and unit name into their `SuratTugasPenerima` row, freezing what the letter shows;
- copies the signer's name into `penandatanganNama`;
- sets `siapTtdPada`;
- adds a PESAN entry from the petugas: "Naskah siap ditandatangani. Nomor: {nomor}."

**Buka kunci** (unlock) clears `siapTtdPada` and adds the entry "Naskah dibuka kembali untuk perbaikan". Both actions are audited, without content.

### 8.4 Download the DOCX
`GET /api/v1/layanan/tiket/[id]/surat-tugas/docx` is for the **PENJAWAB only**. Everyone else, the owner included, gets the uniform 404.
- It works while the ticket is `DIPROSES`, locked or not. Before locking, the nomor and tanggal print as dotted blanks.
- The file is generated on demand and never stored.
- File name: `surat-tugas-{first 8 chars of tiketId}.docx`. No names, so no PII in the file name.

### 8.5 Unggah naskah final
`POST /api/v1/layanan/tiket/[id]/surat-tugas/final`
- Allowed only while the ticket is `DIPROSES` **and locked**.
- Accepts exactly one **PDF**, up to 5 MB, with the type checked from the file's magic bytes. Reuse the lampiran validation.
- In one transaction, guarded on the current status, it adds a PESAN entry carrying the file as a `TiketLampiran`, sets `DIKABULKAN` and adds a PERUBAHAN_STATUS entry.
- The requester then downloads the signed PDF through the existing lampiran route.

### 8.6 Tolak
`DITOLAK` with a required note, from `TERBUKA` or `DIPROSES`. This is the existing behaviour.

## 9. Generating the DOCX

**Libraries:** `docxtemplater` + `pizzip`. Both are pure JavaScript with no system packages and no Dockerfile change.

**Template:** `src/infrastructure/naskah/templates/surat-tugas.docx`, made from the owner's sample surat tugas. It keeps the logo, uses Bookman Old Style, and replaces the variable text with tags. SDM's Word has the font, so the layout renders as in the sample.

**Layers:**
- The port `INaskahSuratTugasRenderer.render(data: DataSuratTugas): Promise<Uint8Array>` lives in `core`.
- A pure function in `core` builds `DataSuratTugas` from the row, the satker and the signer. This is where the logic is, and it is unit tested.
- The docxtemplater adapter lives in `infrastructure` and is wired in the application composition.

**Letter content:**
- **Kop and signer title:** "Badan Pusat Statistik …" from the satker's `UnitKerja.name`, with a leading "BPS" spelled out. `shortcut: assumes satker names start with "BPS "; add a UnitKerja.namaResmi column if one of the 6 satker rows does not follow it.`
- **Menimbang:** `SuratTugas.menimbang`.
- **Mengingat:** `SuratTugas.mengingat`, then the rujukan as the last item when one exists: "{pengirim} Nomor: {nomor} tanggal {tanggal}."
- **Kepada, for a pegawai** (as in the sample):
  ```
  {nama}
  NIP. {nip} / {pangkat} ({golongan with a dot, e.g. III.d})
  {jabatan} {unit name}
  ```
- **Kepada, for a mitra:**
  ```
  {nama}
  SOBAT ID. {sobatId} / Mitra Statistik
  {posisi}
  ```
  Without a SOBAT ID, the second line is just "Mitra Statistik".
- **More than 5 people:** "Kepada" reads "Nama-nama sebagaimana terlampir". A Lampiran page with a table follows, with columns No, Nama, NIP/SOBAT ID, Pangkat/Gol., Jabatan/Posisi.
- **Untuk:** `SuratTugas.untuk`.
- **Place and date:** "{kotaPenetapan}, {tanggalSurat in Indonesian, e.g. 3 Desember 2026}".
- **Signature block:** "{sebutan} Kepala Badan Pusat Statistik / {satker}," then a blank space, then `penandatanganNama`.

**Pangkat names:** a static table in `src/shared/utils/pangkat.ts` maps I/a "Juru Muda" through IV/e "Pembina Utama". A golongan outside the table, such as a PPPK grade, prints only the golongan.

**Escaping:** keep docxtemplater's default escaping of values, and use no raw-XML (`{@…}`) tags, so user text cannot inject Word markup.

## 10. Security and privacy

- Ticket readers are unchanged (`muatTiketBerizin`). The DOCX route is PENJAWAB-only with a uniform 404, and nobody answers their own ticket (existing rule).
- The mitra file is never stored or logged. Only nama, posisi and SOBAT ID survive parsing.
- NIP and SOBAT ID appear in the letter because the letter needs them. They never appear in logs, audit entries, notifications or file names.
- Status changes, lock and unlock are audited without content. SUPER_ADMIN still does not read ticket content (contract §11).
- Every text field has a length cap (§5). Dates are validated server-side.

## 11. Implementation tickets

| # | Ticket | Blocked by |
|---|---|---|
| 1 | Generic `DIPROSES` status: enum migration, transition table with from-statuses, `STATUS_AKTIF` used in all 31 places, Proses button, badge | n/a |
| 2 | `SURAT_TUGAS` jenis: models, `UnitKerja.kotaPenetapan`, create and edit form with pegawai picker and manual mitra entry | 1 |
| 3 | Mitra xlsx import (preview route and UI) | 2 |
| 4 | Petugas edit, signer, lock and unlock, DOCX generation (template, data builder, pangkat table) | 2 |
| 5 | Final upload action and progress stepper | 1, 4 |

## 12. Verification

- **Unit:**
  - transition table: DIPROSES rows, owner cannot cancel from DIPROSES, `SURAT_TUGAS → DIKABULKAN` rejected on the generic route;
  - mitra parser, with a fixture containing a blank row, a "Penawaran Kerja Dibatalkan" row, duplicate SOBAT IDs and a missing header;
  - pangkat table;
  - `DataSuratTugas` builder: 5 versus 6 people, mitra without a SOBAT ID, rujukan present or absent, Plh. signer;
  - DOCX render: the output text contains the expected lines, and `<`, `&` and `>` stay escaped.
- **Route and authorization:**
  - the DOCX route returns 404 to the owner and to outsiders;
  - the final upload rejects non-PDF files and unlocked tickets;
  - the mitra preview returns only the three fields.
- **Integration**, on an isolated `menara_<slug>_test` database:
  - create → Proses → lock → final upload, in one run;
  - the guarded status update works with `DIPROSES`;
  - replies are allowed while `DIPROSES`;
  - pegawai rows are re-snapshotted on lock.
- **E2E, headless:** `e2e/layanan.spec.ts` covers the requester flow, the mitra import and the petugas flow, including stepper states. It runs in CI against the production image. Role and navigation change, so run `bun run test:e2e`.
- **Manual (owner):** open a generated DOCX in Word and compare it with the sample letter.
- **Checks:** `bun run check` and `bun run test:integration`.

## 13. Open items

- **Mengingat basis.** The owner chose Perka BPS 2/2025 on OTK BPS. Contract §8 says Perka BPS 3/2026 replaced Perka BPS 5/2023. Confirm before release whether the default Mengingat should also cite 3/2026. Implementation is not blocked, because the default is one constant.
- **Satker names.** Before ticket 4, confirm the kop assumption (§9) against the 6 real `UnitKerja` rows.
- **Defaults chosen without discussion:**
  - at most 100 people per letter;
  - the final file must be a PDF;
  - `DIPROSES` cannot go back to `TERBUKA`;
  - the people being assigned get no notification.
- **Later:** SK Tim Kerja as the next jenis.

## 14. Implementation notes: petugas edit, lock and DOCX (#98)

Where the built behaviour is more specific than §8–§9:

- **Routes.** Petugas edit is `PATCH …/surat-tugas/petugas` (its own schema), separate from the requester's `PATCH …/surat-tugas`, so the requester route can never write menimbang, mengingat, nomor or signer. Lock is `POST …/surat-tugas/kunci`, unlock is `DELETE` on the same path, and the DOCX is `GET …/surat-tugas/docx`. See `docs/api.md`.
- **Locking order.** Edit, lock and unlock each lock the `tiket` row first (`status = 'DIPROSES'`), then guard `surat_tugas.siap_ttd_pada`. A losing racer writes nothing and gets `409`.
- **Signer.** `penandatanganPegawaiId = null` means "the satker's kepala now"; it is resolved when the DOCX is built and when the letter is locked, so a change of kepala never needs a row write. Another pegawai must be active and must carry the sebutan "Plh." or "Plt."; picking the kepala explicitly is stored as the default. At lock time the resolved pegawai id, sebutan and name are written to the row. Unlock clears the lock and the frozen name but keeps the pegawai and sebutan.
- **Re-snapshot.** Lock re-reads every PEGAWAI row from `pegawai` (name, NIP, golongan, jabatan + unit) in letter order. A pegawai who is no longer active fails the lock with `PEGAWAI_TIDAK_AKTIF` instead of printing stale data. MITRA rows are never touched.
- **Visibility.** A requester sees the stage (`siap_ttd_pada`) and the thread entry that carries the nomor, but `GetTiket` blanks nomor, tanggal surat and signer for everyone except the answering petugas. Petugas edits add no thread entry and do not notify the requester; lock and unlock add the fixed entries of §8.3 and count as a petugas reply.
- **DOCX.** `susunDataSuratTugas` (core, pure) builds a flat `DataSuratTugas`; `DocxtemplaterSuratTugasRenderer` fills `src/infrastructure/naskah/templates/surat-tugas.docx`. The template follows the owner's signed sample (Folio page, Bookman Old Style 11 pt, logo, "Label : isi" blocks, "Memberi Tugas" before "Kepada", signature block without a trailing comma as in the sample). It is generated by `scripts/build-surat-tugas-template.ts` so its XML is reviewable; a Word-edited replacement works as long as each `{tag}` stays inside one run. Values pass through docxtemplater's XML escaping, control characters are stripped, and the template has no `{@…}` tags. `next.config.ts` lists the template in `outputFileTracingIncludes` so the standalone build ships it.
- **Mengingat punctuation.** Items are closed with `;` and the last with `.`, so the rujukan (always last) ends the list. The default wording stays the draft in `MENIMBANG_BAWAAN` and `MENGINGAT_BAWAAN`. The owner's sample cites UU 16/1997 and Perka BPS 3/2026, which the default does not; see §13.
- **Pangkat.** `src/core/services/pangkat.ts` (re-exported by `src/shared/utils/pangkat.ts`) maps I/a–IV/e; a golongan outside it prints alone.
- **Kop assumption (§13).** The six seeded satker names all start with "BPS ", so the kop and signer title derive from the name. Check the production rows before release.
- **Not in this ticket.** The progress stepper and the final signed-PDF upload (§8.5) belong to #99 (§15).

## 15. Implementation notes: final upload and stepper (#99)

- **Route.** `POST …/surat-tugas/final` reads the form with the lampiran reader (`bacaFormPesan`: 5 MB per file, magic bytes), rejects any text field, and passes the files to `UnggahNaskahFinal`. The use case owns the "exactly one PDF" rule, then reuses `muatSuratTugasPetugas` (404 for a ticket the caller cannot see, 403 unless the answering petugas, 409 unless `DIPROSES`) and answers 409 `BELUM_DIKUNCI` while unlocked. No new status row and no schema change.
- **One transaction.** `ITiketStore.selesaikanSuratTugas` takes the `tiket` row lock first, like edit, lock and unlock (`status = 'DIPROSES'`, setting `DIKABULKAN`, `ditutup_pada` and the petugas activity stamp), then guards `surat_tugas.siap_ttd_pada` against the exact value the use case read. An unlock, or an unlock followed by a re-lock, between read and write therefore fails with 409 `STATUS_SUDAH_BERUBAH` and writes nothing. Then it writes the PESAN entry ("Naskah final yang sudah ditandatangani terlampir.") with the PDF as its `TiketLampiran`, the PERUBAHAN_STATUS entry `DIPROSES → DIKABULKAN`, the reader stamp and an audit entry without file name or content. Two concurrent uploads, or an upload racing an unlock, leave exactly one winner.
- **Download.** The requester, and everyone else who may see the ticket, fetch the PDF through the existing lampiran route (`AmbilLampiran`); nothing new.
- **Stepper.** `tahapSuratTugas(status, siapTtdPada)` (core, pure) derives the stage; the page shows it with `TahapSuratTugasTracker`, a static read-only `<ol>` (not the form stepper, which is a button row for forms). A ticket in `DITOLAK` or `DIBATALKAN` shows two steps, Diajukan then the final state: whether the rejection came before or after Diproses is not stored, so it is not guessed.
- **UI.** `PanelNaskah` shows "Unggah naskah final" only while the letter is locked: a labelled PDF picker plus a `ConfirmDialog`, since the action closes the ticket.
