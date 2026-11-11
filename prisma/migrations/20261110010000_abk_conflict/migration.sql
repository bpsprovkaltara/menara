CREATE TABLE "abk_conflict_observation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "pegawai_id" TEXT NOT NULL REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "satker_sumber_id" TEXT NOT NULL REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "nama_jabatan_sumber" TEXT NOT NULL,
  "source_row" INTEGER NOT NULL,
  "workbook" TEXT NOT NULL,
  "regulation" TEXT NOT NULL,
  "observed_unit_kerja_id" TEXT NOT NULL,
  "observed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "active" BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX "abk_conflict_origin_key" ON "abk_conflict_observation"("pegawai_id", "satker_sumber_id", "nama_jabatan_sumber");
CREATE INDEX "abk_conflict_observation_satker_sumber_id_idx" ON "abk_conflict_observation"("satker_sumber_id");
CREATE TABLE "abk_conflict_transition" (
  "id" BIGSERIAL NOT NULL PRIMARY KEY,
  "observation_id" TEXT NOT NULL REFERENCES "abk_conflict_observation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "active" BOOLEAN NOT NULL,
  "reason" TEXT NOT NULL,
  "unit_kerja_id" TEXT NOT NULL,
  "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "abk_conflict_transition_observation_id_occurred_at_idx" ON "abk_conflict_transition"("observation_id", "occurred_at");

-- History is transaction-local to every legitimate correction path, including
-- roster imports. Readers still evaluate live data (effective dates can pass
-- without a write), rather than treating this historical state as a label.
CREATE FUNCTION menara_refresh_abk_conflicts(employee_id TEXT, cause TEXT, origin_id TEXT DEFAULT NULL) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  observation RECORD;
  employee RECORD;
  assignment_count INTEGER;
  valid_count INTEGER;
  is_active BOOLEAN;
BEGIN
  -- Serialize on the employee before reading state. Separate commands give this
  -- VOLATILE function a fresh READ COMMITTED snapshot after a lock wait.
  PERFORM id FROM pegawai WHERE id = employee_id FOR NO KEY UPDATE;
  PERFORM id FROM abk_conflict_observation WHERE pegawai_id = employee_id ORDER BY id FOR UPDATE;
  SELECT * INTO employee FROM pegawai WHERE id = employee_id;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT count(*), count(*) FILTER (WHERE f.satker_id = employee.unit_kerja_id AND f.deleted_at IS NULL)
    INTO assignment_count, valid_count
    FROM penugasan_jabatan p JOIN formasi_jabatan f ON f.id = p.formasi_jabatan_id
    WHERE p.pegawai_id = employee_id
      AND (p.tgl_mulai IS NULL OR p.tgl_mulai <= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Makassar')::date)
      AND (p.tgl_selesai IS NULL OR p.tgl_selesai >= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Makassar')::date);
  FOR observation IN SELECT * FROM abk_conflict_observation WHERE pegawai_id = employee_id AND (origin_id IS NULL OR id = origin_id) FOR UPDATE LOOP
    is_active := employee.deleted_at IS NULL AND employee.status::text = 'AKTIF'
      AND employee.unit_kerja_id <> observation.satker_sumber_id
      AND NOT (assignment_count = 1 AND valid_count = 1);
    IF observation.active IS DISTINCT FROM is_active OR cause = 'IMPORT_OBSERVATION' THEN
      UPDATE abk_conflict_observation SET active = is_active WHERE id = observation.id;
      INSERT INTO abk_conflict_transition(observation_id, active, reason, unit_kerja_id)
        VALUES (observation.id, is_active, cause, employee.unit_kerja_id);
    END IF;
  END LOOP;
END;
$$;
CREATE FUNCTION menara_abk_conflict_change() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE employee_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'abk_conflict_observation' THEN
    PERFORM menara_refresh_abk_conflicts(NEW.pegawai_id, 'IMPORT_OBSERVATION', NEW.id);
  ELSIF TG_TABLE_NAME = 'pegawai' THEN
    PERFORM menara_refresh_abk_conflicts(NEW.id, 'EMPLOYEE_CORRECTION');
  ELSIF TG_TABLE_NAME = 'formasi_jabatan' THEN
    FOR employee_id IN SELECT DISTINCT pegawai_id FROM penugasan_jabatan WHERE formasi_jabatan_id = NEW.id LOOP
      PERFORM menara_refresh_abk_conflicts(employee_id, 'PLACEMENT_CORRECTION');
    END LOOP;
  ELSE
    IF TG_OP <> 'INSERT' THEN
      PERFORM menara_refresh_abk_conflicts(OLD.pegawai_id, 'PLACEMENT_CORRECTION');
    END IF;
    IF TG_OP <> 'DELETE' THEN
      PERFORM menara_refresh_abk_conflicts(NEW.pegawai_id, 'PLACEMENT_CORRECTION');
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER abk_conflict_observed AFTER INSERT ON abk_conflict_observation
  FOR EACH ROW EXECUTE FUNCTION menara_abk_conflict_change();
CREATE TRIGGER abk_conflict_employee_corrected AFTER UPDATE OF unit_kerja_id, status, deleted_at ON pegawai
  FOR EACH ROW EXECUTE FUNCTION menara_abk_conflict_change();
CREATE TRIGGER abk_conflict_placement_corrected AFTER INSERT OR UPDATE OR DELETE ON penugasan_jabatan
  FOR EACH ROW EXECUTE FUNCTION menara_abk_conflict_change();
CREATE TRIGGER abk_conflict_formasi_corrected AFTER UPDATE OF satker_id, deleted_at ON formasi_jabatan
  FOR EACH ROW EXECUTE FUNCTION menara_abk_conflict_change();
