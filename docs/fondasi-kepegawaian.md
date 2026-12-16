# Employee and position foundations

<a id="fondasi-pegawai--jabatan--catatan-keputusan"></a>

- **Agreed** 2026-09-18.
- **Status** Product decision with phased implementation. Reference grades and unit heads are reflected in the schema. Lifecycle changes, automatic history, general assignments, retiring manual CRUD and `SAFE_MERGE`, and the replacement sync contract are future work. Use the active source to determine what is implemented.
- **Purpose** Durable product decisions that guide implementation after the planning artifacts are archived.

## 1. Why this document exists

<a id="1-kenapa-dokumen-ini-ada"></a>

The business process review on 2026-09-12 found four independent records for an employee’s position. These were the source text in `pegawai.jabatan`, the `pegawai.jabatanId` link, the derived `jenisJabatan` and `jenjangJabatanId` fields, and the seat assignment. Realizing a promotion left the profile unchanged. Manual position history lagged behind. Study-assignment status lived in three places, and there was no process for an employee retiring or transferring. The decisions below assign an owner to every fact.

## 2. Findings behind the decision

<a id="2-fakta-lapangan-yang-mendasari-keputusan"></a>

These observations describe the files and code reviewed in September 2026. The export counts describe the sample from 19 May 2026. Regulatory references record what informed the decision at that time.

1. The only workbook from the official system was the SIMPEG export `Daftar Pegawai_<tanggal>.xls`. The personnel team can export it every month. The team prepared the four other workbooks in `docs/resources/` manually for analysis; they are not authoritative.
2. The SIMPEG export had 193 rows and the columns NIP BPS, NIP, Nama, Kode.Org, Jabatan, Wilayah, TMT Jab., Gol.Akhir, TMT Gol., Status, Pend.(SK), Tgl.Ijazah, TMT CPNS, MKS thn/bln, Tempat/Tgl Lahir, JK, Agama and Username. It lacked assignment position, email, mobile number, supervisor and Plt fields.
3. `Kode.Org` distinguished Bagian and Subbagian. 92000 identified BPS Provinsi (technical), 92100 identified Bagian Umum Provinsi (19 people), 92800 identified BPS Kabupaten/Kota, and 92810 identified Subbagian Umum kab/kota (17 people). The importer at the time read only `Wilayah` and lost this distinction.
4. The `Status` column combined two facts, as in `PNS - TB Dalam Negeri - Mandiri di Universitas Terbuka`.
5. PPPK grades appeared as Roman numerals (V, VII and IX, 27 rows). The `golongan` reference covered only II/a–IV/e at the time, leaving PPPK without `golonganId`.
6. There were 38 rows with positions listed as "Staf …" or "Fungsional Umum …". They covered 21 PPPK, all 10 CPNS, six PNS and one TB. "Staf" lacks an official position designation.
7. `src/shared/utils/jabatan.ts` normalized 35 SIMPEG strings to 23 canonical names. It removed unit suffixes except on structural positions like "Kepala Subbagian Umum".
8. ABK Kepka 182 organized allocations by satker, with a flat list of 47 seats per satker and a group outside the formation for study assignments. Bagian and Subbagian Umum had no separate allocation.
9. The review recorded that "Pengolah Data" was official under PermenPANRB 41/2018. KepmenPANRB 11/2024 simplified implementing positions to Klerek, Operator and Teknisi. KepmenPANRB 282/2025 replaced it with a one-year adjustment period.
10. The Sync API had no production consumers at the time.

## 3. Principles

<a id="3-tiga-prinsip"></a>

### 3.1 One owner per fact

<a id="31-setiap-fakta-punya-satu-pemilik"></a>

| SIMPEG owns these fields and changes them through the monthly import | The personnel team maintains these fields in Menara |
|---|---|
| Identity (NIP, name, birth data, education) | Occupied ABK seat |
| Work unit (Kode.Org and Wilayah) | Assignments (team roles and satker mandates) |
| Official position and definitive or assigned designation | Unit head appointment |
| Grade and effective date (TMT) | Exit reason and date |
| Employment type (PNS, CPNS, PPPK) | Contact details (email and mobile number) and photo |
| Study-assignment status | Position, unit and assignment catalogs |

Menara forms leave SIMPEG-owned fields read-only. Change those fields through the import preview and apply flow.

### 3.2 Three independent placement dimensions

<a id="32-tiga-sumbu-penempatan-yang-terpisah"></a>

- **Work unit** is the employee’s registered address in SIMPEG.
- **ABK seat** is where the employee counts toward staffing. It belongs to a satker.
- **Assignment** is an additional role. An employee can hold several assignments.

### 3.3 Import records facts

<a id="33-impor-tidak-menempatkan-orang-dan-tidak-memberi-akses"></a>

The import records SIMPEG facts, builds history and reports conditions that need follow-up. Seat placement and access grants require an audited human decision.

## 4. Decisions

<a id="4-keputusan"></a>

### 4.1 Position

<a id="41-jabatan"></a>

1. An official position links to the catalog. A null link means SIMPEG has supplied no position, not a catalog entry named "Staf". Do not add "Staf" as a catalog entry: doing so puts fake data into the catalog that could be selected for staffing.
2. Normalize SIMPEG text "Penugasan X" to official position X and retain the assignment designation. It means the employee holds the assignment without a definitive appointment SK.
3. Read position type and level from the catalog and retire the derived employee fields. In statistics, employees without an official position belong to **"Belum ada jabatan resmi"**.
4. Dashboards and HR profiles calculate position composition from official positions. Planning surfaces such as ABK and Peta Jabatan use seats.
5. An employee’s official position and seat are independent facts. Report discrepancies for follow-up.
6. On a nomenclature change, deactivate the old position and give it a single successor link. Multiple old positions can point to the same successor. Old histories and staffing rows keep their old links. If one position splits into several, resolve each seat manually. Use an alias for another spelling of the same position.

### 4.2 Work units and their heads

<a id="42-unit-kerja-dan-kepala-unit"></a>

7. Menara maintains six units, BPS Provinsi and five BPS Kabupaten/Kota. Bagian Umum and Subbagian Umum have no `unit_kerja` row. Kinara now owns team records (ADR 0018).
8. A seat belongs to a satker. `pegawai.unitKerjaId` is the employee’s single organization address.
9. The personnel team appoints the head with an audited manual action, the only writer of `kepala_id`. The candidate must be registered in that unit with a definitive official position. The proposal generalized `jabatan.kepalaSatker` to the leadership flag covering Kepala BPS Provinsi, Kepala BPS Kabupaten/Kota, Kepala Bagian Umum and Kepala Subbagian Umum. The 2026-09-22 decision (G3) called for enforcing the definitive appointment requirement from phase 3. The implemented satker appointment uses the official position configured for that satker, as described in [ADR 0014](adr/0014-kepala-unit-dari-jabatan-resmi.md).
10. After each import, warn about an appointed head who no longer meets the requirements. Do not repair appointments automatically or revoke access silently; leave appointment and access changes to the audited process.
11. Bagian and Subbagian Umum heads can hold KEPALA with a valid empty dashboard scope, represented by `scope-empty-state`. Do not broaden it to the satker. The organizational premise was that BPS Kabupaten/Kota reports to BPS Provinsi under Peraturan BPS 5/2023 Pasal 8. The organic team module was removed under ADR 0018 and #80.

### 4.3 Lifecycle and history

<a id="43-siklus-hidup-dan-riwayat"></a>

12. Generate position and grade history automatically from differences between imports, with TMT from SIMPEG. Use manually sourced history for dates before Menara adoption. A monthly snapshot records only the last of two changes made in the same month.
13. Preview employees missing from the export. Apply requires a reason (retired, transferred out, deceased, dismissed or other) and date. Set the corresponding status and close active seats and assignments on that date, with the outbox entry in the same transaction. Treat every monthly import as a full snapshot and retire "Gabung aman".
14. Report seats and mandates in the old satker when an employee transfers. SIMPEG does not provide the transfer date. Closing the old assignments and placing the employee in a new seat require human decisions.
15. Split SIMPEG `Status` into employment type (PNS, CPNS, PPPK) and study-assignment details, including domestic or overseas, self-funded or sponsored and the institution. Retire `PNS_TB` as an employment type. A row starting with "TB" and no employment type defaults to PNS.

### 4.4 Assignments

<a id="44-penugasan"></a>

16. Keep one assignment history across role types with an optional team. The catalog distinguishes team roles, which require a valid slot in the team, and satker mandates, which attach to a satker. Examples include PPK, Bendahara Pengeluaran, Garda and Pengelola Aplikasi. This is the original general-assignment proposal. Team records have since moved to Kinara.
17. An optional maximum limits active holders per catalog item. A null maximum allows any number and 1 allows a single holder. Enforce it in the use case within one transaction.
18. Assignment SK number and date are optional because the office does not routinely issue them. File uploads are outside this decision.
19. Retain assignment history. **"batalkan"** requires a reason and audit entry and keeps the row. Use **"akhiri"** for an assignment that ends as expected.

### 4.5 Grades

<a id="45-golongan"></a>

20. Use one grade reference with a type column for PNS (I/a–IV/e) and PPPK (I–XVII). Credit thresholds apply only to PNS. Require an employee grade reference, retain SIMPEG source text and block the import on unknown codes. Promotion filters for PNS grades.

### 4.6 Sync API contract

<a id="46-kontrak-sync-api"></a>

21. The intended transition was a one-time switch to the new model without a parallel v1 contract, based on the absence of production consumers in September 2026. See the [current Sync API contract](sync-api.md) for implemented behavior.

## 5. Follow-on decisions confirmed on 2026-09-18

<a id="5-konsekuensi-turunan-dikonfirmasi-2026-09-18"></a>

- **K1** Realizing a plan changes only the seat. The next import changes the work unit once an SK mutasi appears in SIMPEG. Report a satker conflict while the two disagree.
- **K2** Create employees only through import. Retire "Tambah Pegawai" and expose only Menara-owned fields in the edit form. New CPNS employees appear after the next SIMPEG export lists them.
- **K3** Keep `pegawai.jabatan` and `pegawai.golongan` as source text for import previews. Retire `pegawai.jenisJabatan`, `pegawai.jenjangJabatanId`, the `pegawai.jabatanPenugasan` text, `PNS_TB`, "Gabung aman", `Pegawai.role` (`OrganizationRole`), `User.legacyRole` (`AdminRole`), `pegawai.tanggalMasuk` (duplicate TMT CPNS) and `pegawai.eselon` when implementing this decision. Restore the unique seat index per satker and position, which was dropped with the position-name column.

## 6. Affected ADRs

<a id="6-adr-yang-terdampak"></a>

| ADR | Effect of this decision |
|---|---|
| `2026-08-30-kepala-satker-dari-katalog-jabatan` | Superseded. The head appointment anchor moves from a seat to the official position across units. |
| `2026-08-29-katalog-jabatan-kanonis` | Amended. Defines a null `jabatanId` and retires the previously retained employee type and level fields. |
| `2026-09-03-tim-seragam-jabatan-penugasan` | Amended to generalize membership to assignments with optional teams and catalog scope. ADR 0018 later superseded it when the team module was removed. |
| `0005-data-import-strategy` | Amended. Monthly imports become the official operational path beyond initial population. |
| `2026-08-24-tim-kerja-sumbu-kedua` | Superseded by ADR 0018 and #80, which removed the team module. |
| `2026-08-31-retire-existing-manual` | Still applies. |
| `0014-kepala-unit-dari-jabatan-resmi` | Supersedes `0011-kepala-satker-dari-katalog-jabatan` (formerly `2026-08-30-kepala-satker-dari-katalog-jabatan`). Describes the six-satker tree, `unit_kerja.jabatan_kepala_id`, `TetapkanKepalaUnit`, and the single `pegawai.unit_kerja_id` address. Its Bagian/Subbagian organic team model predates ADR 0018. |

## 7. Deferred work

<a id="7-di-luar-lingkup"></a>

- Plt and Plh support. The existing rule leaves the head appointment unset while a Plt is serving.
- Promotion lifecycle after `DIUSULKAN`. Automatic grade history from import supports future work here.
- The "masa kerja di Kaltara" anchor for transfer scoring.
- Reconciling `ProfilPengembangan.statusTbIb` with study-assignment status in the transfer module.
- Employee records document module.
- Team lead permissions.

## References

<a id="rujukan-aktif"></a>

[Database](database.md), [architecture](architecture.md), [API](api.md), [ADR 0014](adr/0014-kepala-unit-dari-jabatan-resmi.md) and [employee services](layanan-kepegawaian.md).
