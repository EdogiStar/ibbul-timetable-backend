-- =====================================================
-- MODULE 11 - DEPARTMENT SCHEDULING PUBLICATION
-- =====================================================

-- Publication is a terminal assignment state.  The existing status checks
-- are replaced rather than changing existing values.
ALTER TABLE department_course_assignments
    DROP CONSTRAINT IF EXISTS department_course_assignments_status_check;

ALTER TABLE department_course_assignments
    ADD CONSTRAINT department_course_assignments_status_check
    CHECK (status IN ('DRAFT', 'CONFIRMED', 'PUBLISHED', 'CANCELLED'));

ALTER TABLE department_slot_allocations
    DROP CONSTRAINT IF EXISTS department_slot_allocations_status_check;

ALTER TABLE department_slot_allocations
    ADD CONSTRAINT department_slot_allocations_status_check
    CHECK (status IN ('AVAILABLE', 'ASSIGNED', 'PUBLISHED', 'CANCELLED'));

ALTER TABLE department_course_assignments
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS published_by UUID REFERENCES users(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS timetable_entry_id UUID REFERENCES timetable_entries(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS department_course_assignments_published_entry_unique
    ON department_course_assignments (timetable_entry_id)
    WHERE timetable_entry_id IS NOT NULL;

-- The function is the publication transaction boundary.  It locks the
-- assignment, allocation, and timetable slot before checking/inserting them.
CREATE OR REPLACE FUNCTION publish_department_course_assignment(
    p_assignment_id UUID,
    p_published_by UUID
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_assignment department_course_assignments%ROWTYPE;
    v_allocation department_slot_allocations%ROWTYPE;
    v_offering course_offerings%ROWTYPE;
    v_course_allocation course_allocations%ROWTYPE;
    v_version timetable_versions%ROWTYPE;
    v_entry timetable_entries%ROWTYPE;
    v_version_code VARCHAR(30);
BEGIN
    SELECT * INTO v_assignment
    FROM department_course_assignments
    WHERE id = p_assignment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Department course assignment not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_assignment.status = 'PUBLISHED' THEN
        SELECT * INTO v_entry FROM timetable_entries WHERE id = v_assignment.timetable_entry_id;
        RETURN jsonb_build_object('assignment', to_jsonb(v_assignment), 'timetable_entry', to_jsonb(v_entry));
    END IF;

    IF v_assignment.status <> 'CONFIRMED' THEN
        RAISE EXCEPTION 'Only confirmed assignments can be published' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_allocation
    FROM department_slot_allocations
    WHERE id = v_assignment.allocation_id
    FOR UPDATE;

    SELECT * INTO v_offering FROM course_offerings WHERE id = v_assignment.course_offering_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Course offering not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_assignment.course_allocation_id IS NULL THEN
        RAISE EXCEPTION 'A lecturer allocation is required before publication' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_course_allocation
    FROM course_allocations
    WHERE id = v_assignment.course_allocation_id
      AND course_offering_id = v_assignment.course_offering_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'The lecturer allocation does not belong to the course offering' USING ERRCODE = 'P0001';
    END IF;

    IF v_assignment.timetable_entry_id IS NULL AND EXISTS (
        SELECT 1 FROM timetable_entries WHERE course_offering_id = v_assignment.course_offering_id
    ) THEN
        RAISE EXCEPTION 'The course offering is already published in the timetable' USING ERRCODE = '23505';
    END IF;

    IF v_assignment.timetable_entry_id IS NULL AND EXISTS (SELECT 1 FROM timetable_entries
               WHERE venue_id = v_allocation.venue_id
                 AND day_id = v_allocation.day_id
                 AND time_slot_id = v_allocation.time_slot_id) THEN
        RAISE EXCEPTION 'The venue is already occupied for this slot' USING ERRCODE = '23505';
    END IF;

    IF v_assignment.timetable_entry_id IS NULL AND EXISTS (SELECT 1 FROM timetable_entries
               WHERE lecturer_id = v_course_allocation.lecturer_id
                 AND day_id = v_allocation.day_id
                 AND time_slot_id = v_allocation.time_slot_id) THEN
        RAISE EXCEPTION 'The lecturer is already occupied for this slot' USING ERRCODE = '23505';
    END IF;

    SELECT * INTO v_version
    FROM timetable_versions
    WHERE faculty_id = v_allocation.faculty_id
      AND session_id = v_allocation.session_id
      AND semester_id = v_allocation.semester_id
      AND status = 'DRAFT'
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        v_version_code := 'DEPT-' || substr(replace(p_assignment_id::text, '-', ''), 1, 25);
        INSERT INTO timetable_versions (code, faculty_id, session_id, semester_id, version_number, status, created_by)
        VALUES (v_version_code, v_allocation.faculty_id, v_allocation.session_id, v_allocation.semester_id, 1, 'DRAFT', p_published_by)
        RETURNING * INTO v_version;
    END IF;

    IF v_assignment.timetable_entry_id IS NULL THEN
        INSERT INTO timetable_entries (
            timetable_version_id, course_offering_id, lecturer_id, venue_id, day_id, time_slot_id
        ) VALUES (
            v_version.id, v_assignment.course_offering_id, v_course_allocation.lecturer_id,
            v_allocation.venue_id, v_allocation.day_id, v_allocation.time_slot_id
        ) RETURNING * INTO v_entry;
    ELSE
        UPDATE timetable_entries
        SET timetable_version_id = v_version.id,
            course_offering_id = v_assignment.course_offering_id,
            lecturer_id = v_course_allocation.lecturer_id,
            venue_id = v_allocation.venue_id,
            day_id = v_allocation.day_id,
            time_slot_id = v_allocation.time_slot_id
        WHERE id = v_assignment.timetable_entry_id
        RETURNING * INTO v_entry;
    END IF;

    UPDATE department_course_assignments
    SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP,
        published_by = p_published_by, timetable_entry_id = v_entry.id,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = v_assignment.id
    RETURNING * INTO v_assignment;

    UPDATE department_slot_allocations
    SET status = 'PUBLISHED', updated_at = CURRENT_TIMESTAMP
    WHERE id = v_allocation.id;

    RETURN jsonb_build_object('assignment', to_jsonb(v_assignment), 'timetable_entry', to_jsonb(v_entry));
END;
$$;
