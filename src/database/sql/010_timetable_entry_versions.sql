-- =====================================================
-- IBBUL TIMETABLE SYSTEM
-- MODULE 10 - TIMETABLE ENTRY VERSIONING
-- =====================================================

-- Link timetable entries to a published or draft timetable version.
-- The column is intentionally nullable so existing automatic scheduler
-- entries remain valid and existing functionality is unchanged.
ALTER TABLE timetable_entries
    ADD COLUMN IF NOT EXISTS timetable_version_id UUID;

-- Add the foreign key only when it does not already exist.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'timetable_entries_timetable_version_id_fkey'
    ) THEN
        ALTER TABLE timetable_entries
            ADD CONSTRAINT timetable_entries_timetable_version_id_fkey
            FOREIGN KEY (timetable_version_id)
            REFERENCES timetable_versions(id)
            ON DELETE SET NULL;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS timetable_entries_timetable_version_id_idx
    ON timetable_entries (timetable_version_id);
