-- Surat tugas spec §4: DIPROSES masih terbuka (ditutup_pada NULL) dan hanya untuk
-- laci PERMINTAAN. CHECK membandingkan `::text`, seperti migrasi layanan sebelumnya.

ALTER TABLE "tiket" DROP CONSTRAINT "tiket_ditutup_sesuai_status";
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_ditutup_sesuai_status"
  CHECK ((status::text IN ('TERBUKA','DIPROSES')) = (ditutup_pada IS NULL));

ALTER TABLE tiket DROP CONSTRAINT tiket_status_sesuai_laci;
ALTER TABLE tiket ADD CONSTRAINT tiket_status_sesuai_laci
  CHECK ((laci::text = 'KONSULTASI' AND status::text IN ('TERBUKA','SELESAI'))
      OR (laci::text = 'PERMINTAAN' AND status::text IN ('TERBUKA','DIPROSES','DIKABULKAN','DITOLAK','DITERUSKAN','DIBATALKAN')));
