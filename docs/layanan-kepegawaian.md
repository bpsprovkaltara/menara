# Employee services decisions

<a id="layanan-kepegawaian--catatan-keputusan"></a>

> Since 2026-11-27 (#77, #80), an ADMIN appoints service officers per satker through `petugas_layanan` (ADR 0018). This replaced the team-based gate. References below to Tim SDM, organic teams or membership describe earlier decisions.

- **Agreed** 2026-09-26. Added decisions on 2026-10-13 (§11), 2026-10-18 (§12) and 2026-12-04 (§13).
- **Implementation** The officer gate, ticket threads, attachments and the Surat Tugas workflow are implemented. Pustaka and the SK number register remain product decisions. The [API](api.md) and source describe current behavior.
- **Research** The original 26 September 2026 research is stored verbatim in the standardization archive and is not a new legal verification. **Not legal advice.** The BPS Provinsi Kalimantan Utara personnel team is the final source for office practice.

## 1. Terms

<a id="1-istilah"></a>

- **Satker** or **satuan kerja** is the employee’s single work unit (`Pegawai.unitKerjaId`), either BPS Provinsi Kalimantan Utara or one of five BPS Kabupaten/Kota offices.
- **Bagian Umum** is in BPS Provinsi. **Subbagian Umum** is in each BPS Kabupaten/Kota. Neither has its own `unit_kerja` row. Use these names in place of “sub-unit.”
- **Tim Kepegawaian** names the function that responds to employee requests. Application access follows the officer assignment and account roles.
- **SK** means Surat Keputusan, a decision issued by an authorized official.
- **SIPECUT** is the official BPS system for leave applications.

## 2. Service sections

<a id="2-tiga-laci"></a>

Konsultasi, Permintaan and Pustaka are independent. A consultation ends when an officer marks it answered. A request ends when granted, rejected, cancelled or, for Perubahan data, forwarded (§6 and §11). Library entries have publication status only.

An answer to a consultation does not grant permission. If a conversation leads to a request, an officer opens a separate linked ticket. The consultation can close while the request remains active. The link stays visible on both tickets.

Only tickets receive official replies and actions. The September 2026 review recorded the ticket requirement as **tidak diatur**, with the closest cited provision being the Bagian Umum personnel administration duties in Peraturan BPS Nomor 3 Tahun 2026 Pasal 8 huruf c. Employees use Konsultasi for questions about SIPECUT and submit leave applications in SIPECUT.

Menara is the single channel for identified personnel services. The corresponding Suaraku category closes as described in §12.

## 3. Who responds

<a id="3-siapa-yang-menjawab"></a>

A ticket follows the employee’s work unit. Officers with an effective assignment at that satker can respond. The queue opens when at least one officer has an effective assignment. Other employees at the satker lack access to the content. An expired assignment ends queue access.

ADMIN appoints officers. Officers acting through the queue have no grant to change employee records, staffing, scores, accounts or the library. While the work unit has no eligible officer, employees see that the service is closed and cannot submit tickets. An ADMIN does not fill the vacant queue.

The earlier team-based decision gave Kepala Subbagian Umum ticket scope for the satker while preserving the existing dashboard rule, including valid empty scope. It excluded Kepala BPS Provinsi, Kepala BPS Kabupaten/Kota and Kepala Bagian Umum from ticket content. The officer assignment now determines queue access. Existing dashboard and approval rights are independent.

## 4. Who reads

<a id="4-siapa-yang-membaca"></a>

Employees see their own tickets, including the names of responding officers, and can have several open at a time.

Provincial ADMIN can view the ordinary queue. They respond only on the provincial route. Every new ticket offers **kirim ke provinsi**. Satker officers cannot read tickets on that route.

Exclusions follow a person across account roles.

- A provincial officer cannot read a provincial employee ticket that excludes them, even if the officer also has ADMIN.
- A Kepala Subbagian Umum cannot read an excluded satker ticket sent to the province even if they also have ADMIN.
- Only provincial ADMIN accounts outside the ticket’s officer exclusion list can read a hidden ticket.
- At least one provincial ADMIN must be outside the provincial service-officer list so hidden provincial tickets have an eligible reader.

The officer-gate review on 26 September 2026 added these decisions.

- A **provincial ADMIN** is an ADMIN account linked to an employee registered at BPS Provinsi. ADMIN accounts without a linked employee, or linked to BPS Kabupaten/Kota employees, lack provincial queue access.
- Officers cannot respond to their own tickets. Menara sends an officer’s ticket to the province automatically.
- The officer exclusion list is captured at creation and never shrinks. Officers who join the relevant satker queue later also lack access to that ticket. A change of position never restores access to a previously excluded ticket.

SUPER_ADMIN cannot read ticket contents through the application. Follow the audited incident procedure for direct database access (§11). Keep question text, NIP and file contents out of logs and notification text.

Notifications stay in Menara, with one exception decided on 28 December 2026: the ticket owner also gets a WhatsApp message when an officer replies or changes the status. It contains only the short ticket number, the status and a prompt to open Menara. Officers and named recipients get no WhatsApp message. Employees receive notifications about replies and status changes. Officers receive notifications about new tickets and employee replies in their queue. The queue is oldest first by time waiting for the officer’s reply. The decision defined neither email notifications nor a response deadline.

## 5. Konsultasi

Consultations cover personnel questions, personal circumstances and concerns about a supervisor. The employee can attach files, which inherit the ticket’s reader permissions. Use the BPS reporting channel for violations. If a violation report appears in a consultation, the officer replies with directions to that channel and closes the ticket. Leave the content and routing intact.

Consultations have a thread. An employee reply returns the ticket to the queue. An officer closes it when the question is answered. The closed thread is read-only and a new matter needs a new ticket.

Employees can ask about leave, transfers, study assignments and promotions. Apply for those services through their official channels.

## 6. Permintaan

| Type | Meaning of granted |
|---|---|
| Salinan Surat Keputusan | The officer attaches at least one file with a copy of the issued SK under its existing number. This request opened with Permintaan after attachments were available. |
| Permintaan SK | For a new SK (decision of 2026-12-10), the officer attaches at least one file with the issued SK. Request fields are title and description. This type does not originate from a consultation. |
| Nomor Surat Keputusan | In the planned register, the officer records the complete number supplied by Tim Kepegawaian in the issuing satker’s SK register. Menara records supplied numbers. |
| Perubahan data | The officer records where the change was made or forwards it (§11). Attendance corrections belong to this category. Tickets do not modify attendance or employee data. The regulatory status was recorded as **tidak diatur**. |
| Surat Tugas | The officer uploads the signed assignment letter. See §13. |

Employees can open requests directly. Officers can open eligible requests from consultations. Employees can cancel while a request waits for an officer. A decision stays final even if the employee has another question, and the thread stays readable. Use a new request for new work. For **Diproses**, see §13.

An authorized officer changes the request status. A hidden ticket’s responding provincial ADMIN must be eligible to read it.

Transfers, study assignments, promotions and leave stay outside the request types. Use Konsultasi for questions. Official BKN proposals stay in SIASN and leave stays in SIPECUT. For SK, Menara handles ticketing and the proposed recording of supplied numbers. SK issuance, generation and signing remain outside Menara.

## 7. Pustaka

When implemented, published entries are available to all signed-in users, including those whose satker queue is closed. Only provincial ADMIN can add, change or withdraw entries. Each entry needs a link to the official copy and a human-confirmed status for all Kalimantan Utara. The statuses are **berlaku**, **diubah**, **mencabut**, **dicabut** and **tidak dapat diverifikasi**.

The initial content comes from the regulations whose text or metadata was reviewed on 26 September 2026. Verify status independently before publication. During the review, JDIH BPS still displayed copies of disciplinary regulations that had been revoked nationally.

## 8. Related module decisions

<a id="8-keputusan-yang-menyentuh-modul-yang-sudah-ada"></a>

The employee’s single organizational address stays at the satker. The earlier organic-team proposal under Peraturan BPS Nomor 3 Tahun 2026 covered Bidang Produksi Statistik and Bidang Pengolahan, Diseminasi, dan Evaluasi Statistik, each led by a Kepala Bidang once a SIMPEG code was available. It called for creating rows only when those codes were known. ADR 0018 later removed Menara’s team module.

The earlier functional team decision recorded the legal basis as **tidak diatur**. It withdrew the citation to Pasal 15 of Peraturan BPS Nomor 5 Tahun 2023 after its repeal by Peraturan BPS Nomor 3 Tahun 2026. Items 16 and 18 of the 22 September 2026 research are historical context.

Transfer and study-assignment score values stay in `parameter_poin`. The decision withdrew the Peraturan BPS Nomor 4 Tahun 2022 citation from module docs, `src/shared/utils/skoring.ts`, `src/presentation/components/app/term-abbr.tsx` and `/mutasi`. The status remains **tidak diatur** pending a verified match to the source document’s tables. The module stays available.

## 9. Original rollout order

<a id="9-urutan-bangun"></a>

Each phase had its own implementation plan and depended on use of the preceding phase.

1. Establish the per-satker officer gate for ordinary and hidden queues before adding the screens.
2. Add Konsultasi and Permintaan with threads, statuses, attachments, links, in-app notifications and employee and officer views.
3. Add Pustaka with official links, status, provincial ADMIN publishing and access for signed-in users.

## 10. Decisions marked tidak diatur

<a id="10-yang-berlabel-tidak-diatur"></a>

- Requiring a ticket for each personnel matter.
- Sending a ticket to the province.
- Corrections to attendance, and changes to data with a recorded forwarding outcome.
- Transfer and study-assignment scores.
- SK registers in Menara by issuing satker, including eligible SK types.
- Suggested number format `<bulan><tanggal><urut>/<kode satuan kerja>/KPG TAHUN <tahun>`.
- A number date up to 30 days in the future.
- Closing the consultation thread to replies.
- Attachment type, size and count limits, and keeping files after submission.
- Menara as the single personnel service channel and closure of the corresponding Suaraku category.

## 11. Decisions of 13 October 2026

<a id="11-tambahan-keputusan-13-oktober-2026"></a>

Consolidates the 6 and 8 October decisions and the product owner’s 13 October answers, updating §2, §4, §5, §6 and §10.

**Cuti.** SIPECUT handles leave applications. Use Konsultasi for help with SIPECUT.

**Perubahan data.** Attendance corrections are a category of this request type. The employee submits the official correction through the BPS attendance application. The ticket lets the personnel team follow up.

**Diteruskan.** A terminal state for Perubahan data. The responding officer records who received the request and how it was passed on. Menara records the outcome only. The Kepala sees no content and receives no notification. The employee cannot cancel the request or return it to the waiting state.

**Buku nomor SK.**

- An issuing satker may have one or more SK registers. Kearsipan retains the buku nomor surat dinas.
- An officer of the issuing satker manually records the full number and can mark it cancelled.
- Employees request a number from their own satker register. The provincial routing option is unavailable for this type. Questions about another satker’s register go through Konsultasi.
- Hide Nomor Surat Keputusan until the satker has a register and explain why on the page.
- Provincial ADMIN can create a register for any satker. Opening registers for Kabupaten and Kota offices requires a separate decision. Start with BPS Provinsi.
- Active numbers are unique. Mark an invalid or mistyped number cancelled with a reason. Enter the replacement separately for the same requester and retain the original.
- Backdating is allowed. Officers for the issuing satker and provincial ADMIN can read the register. Requesters see their own numbers.
- The 29 September 2026 decision had called for Menara-generated drafts to have no number. See §13 for the Surat Tugas exception.

**Attachments.** Ticket attachments precede the production gate. Salinan SK opens with Permintaan. Attachments have the same readers as the ticket. Allowed types are PDF, JPEG, PNG and macro-free DOCX (10 December 2026 amendment to [ADR 0015](adr/0015-lampiran-tiket-bytea.md)). DOCX always downloads. PDF and images can open in a new tab. Up to three files per message and 5 MB per file are allowed. Files remain attached after submission. Keep file names and contents out of logs and notifications.

**SUPER_ADMIN.** Ticket content is unavailable. Audit logs can name the creator and responding officer.

## 12. Decisions of 18 October 2026

<a id="12-tambahan-keputusan-18-oktober-2026"></a>

These decisions update §2 and §10 for Suaraku, the BPS Provinsi ticketing system already in production at the time.

- Menara handles identified employee services, including Konsultasi, Permintaan and Pustaka. The two apps do not integrate tickets.
- After verifying the Menara production release, disable Cuti & Kepegawaian in Suaraku on launch day. The Suaraku wizard directs users to Menara. Keep existing Suaraku employee tickets there until resolved.
- Open Konsultasi and ticket attachments together when the old channel closes.
- Keep anonymous feedback, including SDM, and Forum Aspirasi in Suaraku.
- Hide the Suaraku personnel articles with their category. Move the material manually to Pustaka when it is built.

## 13. Decisions of 4 December 2026 for Surat Tugas

<a id="13-decisions-of-4-december-2026-surat-tugas"></a>

These decisions update §6, §11 and the draft SK section specifically for Surat Tugas. See the [Surat Tugas spec](modules/layanan-surat-tugas-spec.md).

**New request type.** Surat Tugas covers any assignment letter signed by a satker head for pegawai or mitra. Requests needing an SPD or travel budget stay in Selindo. This expanded the 30 September 2026 decision beyond personnel matters. The request is granted when the officer uploads the signed letter.

**Draft letter.** Menara produces a DOCX from a fixed template. The officer types the number from the buku surat dinas kept by Kearsipan. Store it on the ticket. Allocation and sequence management remain with Kearsipan. Signing (TTE in SRIKANDI or wet signature) and PDF conversion happen outside Menara. The SK decision in §6 remains in effect.

**New status.** **Diproses** applies to every Permintaan and the officer sets it when work starts. Employees can cancel and edit only while waiting. Replies are allowed in Diproses.

**Readers.** The requester sees stages and the final signed letter. Only the responding officer downloads the DOCX. Named recipients receive neither access nor notifications.

**Mitra data.** The upload is discarded after reading. For rows with selection status "Diterima", only name, position and SOBAT ID are retained.

## Scope of draft SK generation

<a id="batas-pembuatan-konsep-sk"></a>

Research on 29 September 2026 identified a possible draft workflow where Menara could prepare the text and numbering, signing and registration would happen elsewhere. This was an option under study. SK KP stays in SIASN. Menara’s identity data lacks some required inputs, including salary, years of service, prior SK number and rank name. The product owner and Kepegawaian or Bagian Umum would need to determine document types and authority before implementation. The original regulatory research, sources, alternatives and open questions are in the archive. §13 makes the decision for Surat Tugas.

## References

<a id="rujukan-aktif"></a>

[Employee and position foundations](fondasi-kepegawaian.md), [database](database.md), [API](api.md), [glossary](glossary.md) and [Surat Tugas spec](modules/layanan-surat-tugas-spec.md).
