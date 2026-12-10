-- Lampiran tiket menerima DOCX (ADR 0015, amandemen 2026-12-10). Tipe MIME DOCX
-- 71 karakter, melebihi VARCHAR(40). Pelebaran kolom dan CHECK hanya menambah
-- nilai yang sah; baris lama tidak diubah.
ALTER TABLE "tiket_lampiran" ALTER COLUMN "mime_type" TYPE VARCHAR(100);
ALTER TABLE "tiket_lampiran" DROP CONSTRAINT "tiket_lampiran_mime_type";
ALTER TABLE "tiket_lampiran" ADD CONSTRAINT "tiket_lampiran_mime_type"
  CHECK (mime_type IN (
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ));
