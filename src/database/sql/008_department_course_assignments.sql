-- =====================================================
-- IBBUL TIMETABLE SYSTEM
-- MODULE 8 - DEPARTMENT COURSE ASSIGNMENTS
-- =====================================================

-- =====================================================
-- DEPARTMENT COURSE ASSIGNMENTS
-- A course assigned by a departmental examiner to an
-- administrator-created department slot allocation.
-- =====================================================
CREATE TABLE IF NOT EXISTS department_course_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    allocation_id UUID NOT NULL
        REFERENCES department_slot_allocations(id) ON DELETE RESTRICT,

    course_offering_id UUID NOT NULL
        REFERENCES course_offerings(id) ON DELETE RESTRICT,

    course_allocation_id UUID
        REFERENCES course_allocations(id) ON DELETE SET NULL,

    assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,

    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT department_course_assignments_status_check
        CHECK (status IN ('DRAFT', 'CONFIRMED', 'CANCELLED'))
);

-- Each active allocation accepts at most one course assignment.
CREATE UNIQUE INDEX IF NOT EXISTS department_course_assignments_allocation_unique
    ON department_course_assignments (allocation_id)
    WHERE status <> 'CANCELLED';

-- A course offering can be assigned to only one active department
-- allocation. A cancelled assignment releases the course offering.
CREATE UNIQUE INDEX IF NOT EXISTS department_course_assignments_course_offering_unique
    ON department_course_assignments (course_offering_id)
    WHERE status <> 'CANCELLED';

CREATE INDEX IF NOT EXISTS department_course_assignments_status_idx
    ON department_course_assignments (status);

CREATE INDEX IF NOT EXISTS department_course_assignments_course_allocation_idx
    ON department_course_assignments (course_allocation_id);
