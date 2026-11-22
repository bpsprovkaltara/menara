# Staff & Position Foundation — Decision Notes

- **Date agreed:** 2026-09-18
- **Status:** A product decision was agreed; implementation is staged. The reference/rank and the unit head/organic team are already reflected in the schema. The lifecycle part, automatic history, general assignments, the removal of CRUD/SAFE_MERGE, and the new sync contract are still the next direction; the active source beats the historical status.
- **Nature of the document:** decision notes (not an implementation spec). This contract is kept durable after the plan artifacts were archived.

This document stands alone: a reader does not need to read the conversation that
produced it.

## 1. Why this document exists

A business process evaluation (2026-09-12) found that the fact "a staff member's
position" lives in four places that do not protect each other: the text
`pegawai.jabatan`, the link `pegawai.jabatanId`, the derived columns
`jenisJabatan`/`jenjangJabatanId`, and the assignment to a formation seat. The consequences:
promotion realization does not update the profile, position history is filled in manually and
always lags behind, the study assignment status is stored in three places, and there is
no process for staff who retire or move.

The root of all those symptoms is one: **it was never decided who owns each
fact**. This document decides it.

## 2. Field facts behind the decisions

Verified directly from files and code, not assumptions.

1. **Only `Daftar Pegawai_<date>.xls` comes from the official system**
   (a SIMPEG export). The Staff team (Kepegawaian) can export it **every month**.
   The four other workbooks in `docs/resources/` were made manually by the
   Staff team for analysis and are not authoritative.
2. **The content of the SIMPEG export** (193 rows as of 19 May 2026): NIP BPS, NIP, Name,
   Kode.Org, Position, Region, TMT Pos., Final Rank, TMT Rank, Status,
   Education (SK), Diploma Date, TMT CPNS, MKS yr/mo, Place/Date of Birth, Sex, Religion,
   Username. There is **no** column for assignment position, email, phone number,
   supervisor, or Plt.
3. **Kode.Org distinguishes Division/Sub-division**: 92000 BPS Province (technical), 92100
   Province General Division (19 people), 92800 BPS Regency/City, 92810 General
   Sub-division of a regency/city (17 people). The import currently only uses the column `Wilayah`,
   so the Division/Sub-division information is lost.
4. **The `Status` column mixes two facts**, e.g.
   `PNS - TB Dalam Negeri - Mandiri di Universitas Terbuka`.
5. **PPPK ranks are Roman numerals** (V/VII/IX, 27 rows). The reference table
   `golongan` only holds II/a–IV/e, so PPPK has no `golonganId`.
6. **38 rows with the position "Staf …"/"Fungsional Umum …"**: 21 PPPK, 10 CPNS
   (all of the CPNS), 6 PNS, 1 TB. "Staf" is not an official nomenclature of any kind.
7. **Position name normalization already works**: 35 SIMPEG texts become 23 canonical
   names (`src/shared/utils/jabatan.ts`). The unit suffix is dropped, except for
   structural positions such as "Kepala Subbagian Umum".
8. **The ABK Kepka 182 allocation is arranged per satker** (a flat list of 47 seats per
   satker, plus a group outside the formation for study assignments). There is no
   separation of General Division/Sub-division seats.
9. **Executor position nomenclature changed because of regulation.** "Pengolah Data"
   was official in the era of PermenPANRB 41/2018; executor positions were later simplified
   (Klerek/Operator/Teknisi) through KepmenPANRB 11/2024, which was revoked and
   replaced by KepmenPANRB 282/2025 with a one-year adjustment deadline.
10. **The Sync API is not used by a production consumer yet**; Menara is still under
    full development.

## 3. Three principles

### 3.1 Every fact has one owner

| Owned by SIMPEG — only changes through the monthly import | Owned by Menara — managed by the Staff team |
|---|---|
| Identity (NIP, name, birth data, education) | The formation seat occupied |
| Work unit (Kode.Org + Region) | Assignments: team roles and satker mandates |
| Official position + the definitive/assignment marker | The unit head assignment |
| Rank + TMT | The reason and date of leaving |
| Employment type (PNS/CPNS/PPPK) | Contact (email, phone number), photo |
| Study assignment state | The position catalog, the unit list, the assignment catalog |

SIMPEG-owned columns **cannot be edited** through a Menara form. The only
path of change is the import, which already has a preview stage.

### 3.2 Three separate placement axes

- **Work unit** — where the staff member is registered according to SIMPEG.
- **Formation seat** — where the staff member is counted in the ABK. Always attached to
  the satker, not to the Division/Sub-division.
- **Assignment** — an additional role; one staff member may hold many.

### 3.3 Import does not place people and does not grant access

An import records the SIMPEG facts, builds the history, and reports what needs
follow-up. Placement into a seat and granting access remain audited human
decisions.

## 4. Decisions

### 4.1 Positions

1. The official position is a link to the catalog. **Empty means "SIMPEG has not
   listed a position"**, not a catalog entry named "Staf". Putting
   "Staf" into the catalog means putting fake data there that can be chosen for
   a formation.
2. The text "Penugasan X" in SIMPEG is recorded as **the official position X with
   the marker *assignment*** (not definitive), because it means the staff member is assigned
   without a definitive position SK. Normalization **parses** the word "Penugasan"
   into a marker, instead of dropping it as it does now.
3. **The position type and level are read from the catalog.** The derived columns in
   the staff table are removed. Staff without an official position go into their own
   statistics category: **"Belum ada jabatan resmi"** (No official position yet), not merged into
   Pelaksana.
4. **Position composition statistics** (the dashboard, the HR profile) are computed from the
   official position. The seat is used on the planning surfaces (ABK, Position
   Map).
5. The official position and the seat are **two facts that may legitimately differ**; the
   difference is shown as a finding, not forced to be equal.
6. **Nomenclature change**: the old position is deactivated and given one
   "replaced by" link (many-to-one). The history and old formations still
   point at the old name. The case of one position splitting into several new
   positions is resolved manually per seat. This differs from an alias, which means
   "a different spelling of the same thing".

### 4.2 Work unit and unit head

7. **Six units** are managed in Menara: BPS Province and 5 BPS Regency/City.
   The General Division and General Sub-division are not `unit_kerja` rows, but organic
   teams under a `FungsiTim` coded `UMUM` (K1).
8. **The formation stays attached to the satker.** `pegawai.unitKerjaId` is always the satker
   and is the staff member's one and only organizational address (K2). Division/Sub-division
   membership is recorded as a time-bound `KeanggotaanTim`, not a second
   location column on the staff member.
9. **Assigning the unit head** stays a manual action of the Staff team, recorded in the
   audit, and is the only writer of `kepala_id`. The candidate requirements:
   (a) registered in that unit, and (b) its official position is **definitive** and
   flagged **unit leadership** (pimpinan unit) in the catalog. The flag `jabatan.kepalaSatker`
   is generalized into *unit leadership* and covers the Head of BPS Province,
   Head of BPS Regency/City, Head of the General Division, and Head of the General Sub-division.
   This rule is the same for a satker and for a Division/Sub-division. The definitive
   requirement is enforced from Part 3 (grill 2026-09-22, G3).
10. After every import, a recorded head who no longer meets the requirements
    appears as a **drift warning** — not fixed automatically and access
    is not quietly revoked.
11. **The General Division/Sub-division is an organic team.** Its membership is recorded
    over time inside the satker (K1–K2), and its chair must be a holder of a
    structural position, linked through `tim_kerja.jabatanKetuaId` (K3). This
    distinguishes it from technical teams whose chair is appointed freely. The chair of the
    Division/Sub-division can still hold the KEPALA role, but their data scope is a
    valid empty one and every surface shows a `scope-empty-state`
    until team membership becomes the basis of the scope in a later part (K4).
    The scope must not be raised to the whole satker. BPS Regency/City stays
    under BPS Province (BPS Regulation 5/2023 Article 8).

### 4.3 Lifecycle and history

12. **Position history and rank history are made automatically** from the difference between
    imports, with the TMT from SIMPEG. A manual entry is only for history before
    Menara was used, and is labeled with a manual source. The accepted limitation:
    two changes in the same month only record the last one.
13. **Staff who disappear from the export**: the preview shows them, and
    applying **requires** a reason (retired, moved out, deceased,
    dismissed, other) together with a date. The status is filled in according to the reason, then
    the active seat and assignments are closed on that date in one
    transaction, including the outbox entry. The monthly import is always treated
    as a full snapshot; the "Safe merge" mode is removed.
14. **Staff who move satker**: the seat and mandates at the old satker are **reported**
    in the queue, not closed automatically. The move date is not available in
    SIMPEG, and the new seat still needs a human decision.
15. **The SIMPEG Status column is split** into employment type (PNS/CPNS/PPPK)
    and study assignment state (including domestic/abroad, self-funded/funded,
    institution). The value `PNS_TB` is removed from the employment type. A row starting with
    "TB" without an employment type is treated as PNS.

### 4.4 Assignments

16. **One assignment history for all role types**, with an optional team.
    Every catalog item states its scope: a *team role* (it must have a team,
    and must be among that team's slots) or a *satker mandate* (no team, attached
    to the satker; e.g. PPK, Disbursing Treasurer, Garda, Application Administrator).
    That way all the roles a staff member has ever held can be read
    from one source.
17. A catalog item has an optional attribute **"maximum active holders"** (empty
    = unlimited, 1 = single), enforced in the use case in one transaction.
18. **The assignment SK number and date are optional** — the office does not yet routinely
    issue them. File upload is not included.
19. Assignment history is never deleted. The action **"cancel"** (a reason is required, the
    row stays and is recorded in the audit) is distinguished from **"end"**
    for an assignment that really ended.

### 4.5 Ranks

20. **One rank reference table** for PNS (I/a–IV/e) and PPPK (I–XVII)
    with a type column. The credit point limit is only filled in for PNS ranks.
    Every staff member must have a rank reference; the SIMPEG text becomes the
    source text, and an unknown code becomes an import blocker. The promotion
    module filters ranks of the PNS type.

### 4.6 The Sync API contract

21. There is no production consumer yet, so the contract is **replaced once**
    following the new model, without maintaining a parallel v1.

## 5. Derived consequences (confirmed 2026-09-18)

- **K1 — Plan realization no longer moves the staff member's work unit.**
  Realization only moves the seat. The new work unit comes in through an import after the
  transfer SK is recorded in SIMPEG. During that gap the staff member appears as a
  satker conflict, and that is indeed the actual state: a transfer is only valid after the SK exists.
- **K2 — Staff are only born from an import.** The "Add Staff" form is removed. The
  edit form only holds Menara-owned columns. A new CPNS appears after being listed in the
  next SIMPEG export.
- **K3 — Column cleanup.**
  - Becoming source text (for the import difference preview, not for display):
    `pegawai.jabatan`, `pegawai.golongan`.
  - Removed: `pegawai.jenisJabatan`, `pegawai.jenjangJabatanId`, the text
    `pegawai.jabatanPenugasan`, the enum value `PNS_TB`, the import mode "Safe merge",
    `Pegawai.role` (`OrganizationRole`), `User.legacyRole` (`AdminRole`),
    `pegawai.tanggalMasuk` (a copy of TMT CPNS), `pegawai.eselon`.
  - Restored: the unique formation index per (satker, position), which was also dropped
    when the position name column was dropped from `formasi_jabatan`.

## 6. Affected ADRs

| ADR | Impact |
|---|---|
| `2026-08-30-kepala-satker-dari-katalog-jabatan` | **Replaced.** The head assignment anchor moves from the formation seat to the official position, and applies to all units |
| `2026-08-29-katalog-jabatan-kanonis` | **Amended.** The meaning of an empty `jabatanId`; the type/level columns in the staff table that were once kept are now removed |
| `2026-09-03-tim-seragam-jabatan-penugasan` | **Amended.** Team membership is generalized into an assignment with an optional team and a catalog scope |
| `0005-data-import-strategy` | **Amended.** The monthly import becomes the official operational path, not an initial fill |
| `2026-08-24-tim-kerja-sumbu-kedua` | Stays. The append-only nature is kept |
| `2026-08-31-retire-existing-manual` | Stays |
| `0014-kepala-unit-dari-jabatan-resmi` | Replaces `0011-kepala-satker-dari-katalog-jabatan` (formerly `2026-08-30-kepala-satker-dari-katalog-jabatan`). The 6-satker tree of Article 8, `unit_kerja.jabatan_kepala_id` per satker, `TetapkanKepalaUnit`, one organizational address `pegawai.unit_kerja_id`, and the Division/Sub-division as organic teams chaired by a structural position |

## 7. Out of scope

- **Plt/Plh** (parked at the product owner's request). As a result, while a Plt
  is in effect the unit head cannot be assigned yet — the same as the current state.
- Closing the promotion cycle (the status after `DIUSULKAN`). The automatic rank
  history from the import opens the way for this later.
- The anchor "length of service in Kaltara" on the transfer score.
- `ProfilPengembangan.statusTbIb`, which overlaps with the study assignment
  state; it becomes a concern of the transfer module.
- The staff documents module.
- Access rights based on team chair.


## Active references

[Database](database.md), [architecture](architecture.md), [API](api.md), [ADR 0014](adr/0014-kepala-unit-dari-jabatan-resmi.md), [services](layanan-kepegawaian.md). The roster numbers/facts in section 2 are findings dated 18 September 2026, not the size of the dataset now. The regulation research evidence is in the original archive and is not a new legal verification claim in this standardization.
