-- =====================================================
-- IBBUL TIMETABLE SYSTEM
-- MODULE 9 - DEPARTMENT USER ASSIGNMENTS
-- =====================================================

-- =====================================================
-- DEPARTMENT USER ASSIGNMENTS
-- Maps users, such as departmental examiners, to departments.
-- Role authorization remains enforced by the application layer.
-- =====================================================
CREATE TABLE IF NOT EXISTS department_user_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,

    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,

    assigned_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,

    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT department_user_assignments_status_check
        CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

-- A user cannot have duplicate active assignments to the same department.
CREATE UNIQUE INDEX IF NOT EXISTS department_user_assignments_user_department_unique
    ON department_user_assignments (user_id, department_id)
    WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS department_user_assignments_user_idx
    ON department_user_assignments (user_id);

CREATE INDEX IF NOT EXISTS department_user_assignments_department_idx
    ON department_user_assignments (department_id);

CREATE INDEX IF NOT EXISTS department_user_assignments_status_idx
    ON department_user_assignments (status);
