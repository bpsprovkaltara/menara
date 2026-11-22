# Staff Services — Decision Notes

- **Date agreed:** 2026-09-26
- **Status:** The product contract is agreed; updated 2026-10-13 (§11) and 2026-10-18 (§12). The officer gate/core services and queries exist; tickets/threads/attachments/library and the service screens did not exist in the route/schema inventory at the time of standardization. Since then tickets/threads (R1) and attachments (R4, ADR 0015) were implemented on the branch `feature/layanan-r1`; the library was not. The withdrawal of the score citation still applies.
- **Nature of the document:** decision notes. Implementation plans refer to this and do not change its content without a new decision.
- **Research:** the study dated 26 September 2026 is kept byte-for-byte in the standardization archive; it is not a new legal verification.
- **Not legal advice.** The Staff team (Kepegawaian) of BPS Provinsi Kalimantan Utara is the final reference for office practice.

This document stands alone. A reader does not need to read the conversation that produced it.

## 1. Terms

- **Satker** = work unit (satuan kerja) = unit kerja = BPS Provinsi Kalimantan Utara and the five BPS Regency/City offices. A staff member's address is only the work unit (`Pegawai.unitKerjaId`).
- **The General Division (Bagian Umum)** is inside BPS Province. **The General Sub-division (Subbagian Umum)** is inside each BPS Regency/City. Both are organic teams, not `unit_kerja` rows.
- **The Staff team (Tim Kepegawaian)** is the function that answers services. It is not a new role name.
- **SK** is a Surat Keputusan (decree): the text of a decision by an authorized official.
- **SIPECUT** is BPS's official system for leave requests. Menara is not a place to request leave.
- The word "sub-unit" is not used.

## 2. Three drawers

Consultation, request, and library stand on their own.

A consultation is done when the officer marks the question as answered. A request is done when it is granted, rejected, or cancelled; for Data changes only, also when it is forwarded (§6, §11). The library has no matter status.

An answered question does not become a permit. If a request arises from a conversation, the officer opens a new request. The two are linked. A consultation may be marked done while that request is still running. The link stays visible in both.

Only a matter that has become a ticket is answered and acted on. A conversation outside Menara produces no official response. The obligation to use the labeled ticket form is **not regulated**. No article requires it. The closest basis is the HR administration task of the General Division in BPS Regulation Number 3 of 2026 Article 8 letter c.

Leave is not requested in Menara. A consultation ticket only explains how to use SIPECUT.

Menara is the only identified staff service channel. The staff category in Suaraku is closed (§12).

## 3. Who answers

A ticket follows the staff member's work unit address.

| The staff member's address | Who answers | The queue is open when |
|---|---|---|
| BPS Regency/City | The person currently recorded as holding the position Head of the General Sub-division in that work unit | That position has a holder |
| BPS Province | Every member of the HR Team (Tim SDM) whose membership is currently valid | The HR Team has at least one member. A chair is not required |

Other members of the General Sub-division team do not see the ticket content. Leaving the position or the HR Team removes that queue access. Changing positions moves the access.

The existing authority of the Head role, including the dashboard and approvals already running, does not grow because of tickets. The ticket scope of the Head of the General Sub-division is all the staff of their work unit. The Head's dashboard scope stays the existing rule, including an empty scope until team membership is recorded.

The HR Team is a functional team in BPS Province only. Its chair is appointed. The basis for forming it is **not regulated**, the same as other functional teams. Regencies and cities have no HR Team. The ones who create the team and fill in its members are the province ADMINs. Queue officers do not change the staff list, formation, score, accounts, or library.

While the requirements in the table are not met, the staff of that work unit cannot send a ticket. The page explains that the service is not open yet. There is no substitute ticket. ADMIN does not reply to fill an empty seat.

The Head of BPS Province, the Head of BPS Regency/City, and the Head of the General Division do not read ticket content.

## 4. Who reads

A staff member only sees their own tickets and may have several open tickets at once. The name of the officer who replies is visible to them.

The province ADMIN sees the normal queue and does not reply there. ADMIN only replies to tickets created with the option **send to province**. That option is on every new ticket, not only on complaints. Work unit officers do not see those tickets.

Hiding follows the person, not just the role.

- A member of the HR Team does not see the hidden tickets of province staff that are hidden from that team, even if their account is also ADMIN.
- The Head of the General Sub-division does not see tickets of their work unit that were sent to the province, even if their account is also ADMIN.
- A hidden ticket is only visible to province ADMIN accounts that are not among the officers excluded on that ticket.
- At least one province ADMIN must not be a member of the HR Team, so that tickets hidden from the province have a reader.

Additional decisions of 26 September 2026, after the review of the officer gate plan:

- **A province ADMIN** is an account with the ADMIN role whose staff member has an address at BPS Province. An ADMIN account without a staff member, or whose staff member has an address at a BPS Regency/City, does not read the queue and does not answer tickets sent to the province.
- An officer does not answer their own ticket. A ticket whose owner is currently a queue officer of their work unit is sent to the province automatically.
- The excluded officers are recorded when the ticket is created, and that record does not shrink afterward. A person who later becomes an officer of that work unit also does not see that ticket. An officer who changes positions still does not read tickets that were once hidden from them.

SUPER_ADMIN does not read ticket content. There is no technical access through the application; direct database access for an incident follows the operating procedure and is recorded (§11). The question content, NIP, and file content are not written to logs or to notification text.

Notifications are only inside Menara. A staff member is notified when their ticket is replied to or its status changes. An officer is notified when there is a new ticket or a staff reply in their queue. There are no emails and no day limit. The queue is ordered from the ticket that has waited longest for an officer's reply.

## 5. Consultation

Its content may cover staff questions, personal circumstances, and complaints about a supervisor. A staff member may attach files. The readers of a file are the same as the readers of the ticket. Reports of violations stay in BPS's channel, not in Menara.

There is a thread. A staff reply returns the ticket to the queue. It is done only when the officer marks it done. After it is done, the thread can only be read; a new matter means a new ticket.

A consultation also holds questions about leave, transfers, study assignments, and promotion. A consultation does not submit those matters.

A report of a violation that is still written in a consultation is answered by pointing to BPS's complaint channel, then marked done. Its content is not turned into a request and is not automatically moved to the hidden route.

## 6. Request

Three types in this round.

| Type | What granted means |
|---|---|
| A copy of an already-issued Surat Keputusan | The officer attaches the copy file to the request. It is not the issuing of a new number. Opened together with the Request drawer, after ticket attachments are available. Granting requires at least one attachment from the officer. |
| Surat Keputusan number | The officer records the SK number given by the Staff team into the SK number book of the work unit that owns the book. Menara records; Menara does not generate or allocate numbers. |
| Data change | The officer records that the change has been made and in which system, or forwards it (§11). Attendance correction becomes a category of this type. The attendance machine and staff data do not change through a ticket. The label is **not regulated**. |

A staff member can create a request directly. An officer can also create one from a consultation. A staff member can cancel a request that is still waiting. Its status becomes cancelled. One that has been granted or rejected cannot be cancelled by the staff member, and does not go back to waiting because of a reply. The thread after a decision can still be read. A new matter is a new request.

The one who changes the status is the officer with authority on that ticket. For a hidden ticket, the one who changes the status is an ADMIN who is allowed to see it.

Outside this round as a request: transfers, study assignments, promotion, and leave; all four only through Consultation. Official proposals to BKN stay in SIASN. Menara does not write to SIPECUT. Menara does not issue, generate, or sign numbers or drafts of Surat Keputusan; Menara records the SK numbers given by the Staff team.

## 7. Library

All logged-in users may read published entries, including while the ticket queue of their work unit is still closed. Only the province ADMIN adds, changes the status of, or withdraws entries. The status is one for all of Kalimantan Utara: in force, amended, revoking, revoked, or cannot be verified. Every entry stores a link to the official copy. An entry is published after a human fills in that status and link.

The initial content is regulations whose text or metadata was opened in the research of 26 September 2026. The JDIH badge is not copied raw. JDIH BPS still shows a copy of a disciplinary regulation that has been revoked nationally.

## 8. Decisions touching existing modules

A staff member's address stays the work unit. The General Division and General Sub-division stay organic teams. The two Divisions (Bidang) in BPS Regulation Number 3 of 2026 (the Statistics Production Division, and the Statistics Processing, Dissemination, and Evaluation Division) follow in the same form: organic teams whose chair must be the Head of the Division, once their SIMPEG code exists. Before then there is no empty row. The decision of 24 September 2026 that rejected a second address still applies.

The existing functional teams stay in use. The citation of Article 15 of BPS Regulation Number 5 of 2023 is no longer the valid basis, because that regulation was revoked by BPS Regulation Number 3 of 2026. The basis for functional teams is written as **not regulated**. The study of 22 September 2026 items 16 and 18 stay as historical notes. Those items are not used as living law.

The transfer and study assignment score numbers stay in `parameter_poin`. The citation of BPS Regulation Number 4 of 2022 is withdrawn from the module document, the comments of `src/shared/utils/skoring.ts`, the term explanation in `src/presentation/components/app/term-abbr.tsx`, and the description of the `/mutasi` page. The score status is **not regulated** until the placement text is read and the table matches. The module is not hidden.

## 9. Build order

Three slices. Each has its own implementation plan. A later slice does not start before the earlier one is in use.

1. **The officer gate.** The HR Team as a functional team at BPS Province. Pure rules: who answers, when the queue opens, who sees hidden tickets. No service screen yet.
2. **Consultation and request.** Threads, status, attachments, links between drawers, notifications inside Menara, the staff page and the officer queue.
3. **Library.** Entries with a status and an official link, filled in by the province ADMIN, read by everyone logged in.

## 10. What is labeled not regulated

- The obligation to handle every staff matter through tickets.
- The send-to-province option.
- Attendance correction.
- Functional teams, including the HR Team.
- The transfer and study assignment score numbers.
- Data change, including the attendance category, and the meaning of forwarded together with its note.
- The SK number book in Menara and its division per issuing work unit.
- The example number pattern `<month><date><sequence>/<work unit code>/KPG TAHUN <year>`, only a helper example.
- The upper limit of the number date: thirty days ahead.
- The type of Surat Keputusan on number recording.
- A ban on replies after a consultation is done.
- Attachment limits: file types, size, count, and the ban on deletion.
- Menara as the only staff service channel and the closing of the staff category in Suaraku.

## 11. Additional decisions of 13 October 2026

Unifies the decisions of 6 and 8 October 2026 and the product owner's answers of 13 October. Changes §2, §4, §5, §6, and §10.

**Leave.** Not requested in Menara and not a request type. Leave is managed by SIPECUT. Questions on how to use SIPECUT go through Consultation.

**Data change.** Attendance correction is merged into a category of this type. The official attendance submission stays in BPS's attendance app; the ticket notifies the Staff team so they can forward it.

**Forwarded.** A final status, only for Data change. The authorized officer must fill in a free-text note about to whom and how the ticket was forwarded. Menara sends nothing, does not notify the Head, and the Head does not read the ticket content. The staff member cannot cancel, and the ticket does not go back to waiting.

**The SK number book.**
- Every issuing work unit may have one or more SK number books. The book of official letter numbers is not managed by Menara and stays with Archives (Kearsipan).
- The officer fills in the full number manually. The officer of the work unit that owns the book (§3) records and cancels numbers.
- A staff member requests a number from the book of their own work unit. The send-to-province option does not apply to number requests. A number needed from another work unit is asked about through Consultation.
- While the requesting work unit has no book, the type Surat Keputusan Number is not offered to them and the page explains why.
- The province ADMIN can create a book for any work unit. Books for regency and city work units are opened by a separate decision; until then, only the BPS Province book.
- The same number is not recorded twice while it is in force. A number is not deleted: a cancelled or mistyped number is marked cancelled together with a reason, then the replacement number is recorded as a new entry for the same requester.
- The number date may go backward. The register is read by the officer who owns the book and by the province ADMIN; the requester sees their own number.
- This does not change the decision of 29 September 2026 that a text drafted by Menara carries no number.

**Attachments.** Ticket attachments are brought forward and released before the service gate opens in production; the SK copy opens after, together with the Request drawer. The readers of a file are the same as the readers of the ticket. Initial limits: PDF, JPEG, and PNG; 5 MB per file; at most 3 files per message; a file cannot be deleted after it is sent. The file name and content are not written to logs or notifications.

**SUPER_ADMIN.** Does not read ticket content. The names of the creator and the officer may appear in the audit log, without content.

## 12. Additional decisions of 18 October 2026

The relation to Suaraku, BPS Province's service ticket app that is already in production. Changes §2 and §10.

**One channel.** Identified staff matters (consultation, request, library) go only through Menara. There is no ticket integration between Menara and Suaraku.

**Closing in Suaraku.** The ticket category Leave & Staff (Cuti & Kepegawaian) in Suaraku is deactivated on the day the Menara service opens in production, after its release is verified. The Suaraku wizard shows a pointer to Menara. Staff tickets that already exist in Suaraku are finished in Suaraku and are not moved.

**Release.** Because the old channel is closed on the same day, the Consultation drawer and ticket attachments open together (§11).

**What stays in Suaraku.** Anonymous criticism and suggestions, including the HR category, and the Aspiration Forum. Menara does not accept anonymous input.

**Knowledge base.** The staff articles in Suaraku are hidden together with their category. Their content is moved manually into the Library when that drawer is built.


## Limits of drafting an SK concept

The research of 29 September 2026 found the option of Menara drafting a text concept, with the number, electronic signature, and registration outside Menara. This is still an option, not a feature or implementation decision; the promotion SK is in SIASN. Menara's identity data does not yet cover all the salary/length of service/previous SK number/rank name that a concept needs. The product owner together with the Staff team/General Division must decide the type of text and the authority before implementation. The regulation study, source pages, alternatives, and open questions are not in the repository — session artifacts are not committed. Do not treat those dated findings as current law.

## Active references

[Foundation](fondasi-kepegawaian.md), [database](database.md), [API](api.md), [glossary](glossary.md).
