-- =====================================================
-- IBBUL TIMETABLE SYSTEM
-- MODULE 7 - DEPARTMENT SLOT ALLOCATIONS
-- =====================================================

-- =====================================================
-- DEPARTMENT SLOT ALLOCATIONS
-- A slot reserved by an administrator for a department.
-- =====================================================
CREATE TABLE IF NOT EXISTS department_slot_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,

    faculty_id UUID NOT NULL REFERENCES faculties(id) ON DELETE RESTRICT,

    session_id UUID NOT NULL REFERENCES academic_sessions(id) ON DELETE RESTRICT,

    semester_id UUID NOT NULL REFERENCES semesters(id) ON DELETE RESTRICT,

    day_id UUID NOT NULL REFERENCES days(id) ON DELETE RESTRICT,

    time_slot_id UUID NOT NULL REFERENCES time_slots(id) ON DELETE RESTRICT,

    venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,

    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',

    allocated_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT department_slot_allocations_status_check
        CHECK (status IN ('AVAILABLE', 'ASSIGNED', 'CANCELLED'))
);

-- A venue cannot be allocated to two departments in the same
-- academic session, semester, day, and time slot unless one
-- of the allocations has been cancelled.
CREATE UNIQUE INDEX IF NOT EXISTS department_slot_allocations_venue_slot_unique
    ON department_slot_allocations (
        session_id,
        semester_id,
        day_id,
        time_slot_id,
        venue_id
    )
    WHERE status <> 'CANCELLED';

CREATE INDEX IF NOT EXISTS department_slot_allocations_department_idx
    ON department_slot_allocations (department_id);

CREATE INDEX IF NOT EXISTS department_slot_allocations_faculty_idx
    ON department_slot_allocations (faculty_id);

CREATE INDEX IF NOT EXISTS department_slot_allocations_period_idx
    ON department_slot_allocations (session_id, semester_id);

CREATE INDEX IF NOT EXISTS department_slot_allocations_status_idx
    ON department_slot_allocations (status);
