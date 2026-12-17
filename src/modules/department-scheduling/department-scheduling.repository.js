const supabase = require("../../database/supabase");

class DepartmentSchedulingRepository {
  async createAllocation(payload) {
    const { data, error } = await supabase
      .from("department_slot_allocations")
      .insert(payload)
      .select()
      .single();

    if (error) throw error;

    return data;
  }

  async findAllocations(filters = {}) {
    let query = supabase
      .from("department_slot_allocations")
      .select("*")
      .order("created_at", { ascending: false });

    const filterColumns = [
      "department_id",
      "faculty_id",
      "session_id",
      "semester_id",
      "day_id",
      "time_slot_id",
      "venue_id",
      "status",
    ];

    for (const column of filterColumns) {
      if (filters[column] !== undefined) {
        query = query.eq(column, filters[column]);
      }
    }

    const { data, error } = await query;

    if (error) throw error;

    return data;
  }

  async findAllocationById(id) {
    const { data, error } = await supabase
      .from("department_slot_allocations")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async updateAllocation(id, payload) {
    const { data, error } = await supabase
      .from("department_slot_allocations")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return data;
  }

  async findDepartmentById(id) {
    const { data, error } = await supabase
      .from("departments")
      .select("id, faculty_id")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async findVenueById(id) {
    const { data, error } = await supabase
      .from("venues")
      .select("id, faculty_id, is_shared, is_active")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async findVenuePermission(venueId, facultyId) {
    const { data, error } = await supabase
      .from("venue_permissions")
      .select("id")
      .eq("venue_id", venueId)
      .eq("faculty_id", facultyId)
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async findAllocationConflict(payload, excludeId = null) {
    let query = supabase
      .from("department_slot_allocations")
      .select("id")
      .eq("session_id", payload.session_id)
      .eq("semester_id", payload.semester_id)
      .eq("day_id", payload.day_id)
      .eq("time_slot_id", payload.time_slot_id)
      .eq("venue_id", payload.venue_id)
      .neq("status", "CANCELLED")
      .limit(1);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data, error } = await query.maybeSingle();

    if (error) throw error;

    return data;
  }

  async findTimetableConflict(payload) {
    const { data, error } = await supabase
      .from("timetable_entries")
      .select("id")
      .eq("session_id", payload.session_id)
      .eq("semester_id", payload.semester_id)
      .eq("day_id", payload.day_id)
      .eq("time_slot_id", payload.time_slot_id)
      .eq("venue_id", payload.venue_id)
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async findActiveAssignmentByAllocationId(allocationId) {
    const { data, error } = await supabase
      .from("department_course_assignments")
      .select("id")
      .eq("allocation_id", allocationId)
      .neq("status", "CANCELLED")
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async findActiveAssignmentByCourseOfferingId(
    courseOfferingId,
    excludeId = null
  ) {
    let query = supabase
      .from("department_course_assignments")
      .select("id, allocation_id")
      .eq("course_offering_id", courseOfferingId)
      .neq("status", "CANCELLED")
      .limit(1);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data, error } = await query.maybeSingle();

    if (error) throw error;

    return data;
  }

  async findActiveDepartmentAssignments(userId) {
    const { data, error } = await supabase
      .from("department_user_assignments")
      .select("department_id")
      .eq("user_id", userId)
      .eq("status", "ACTIVE");

    if (error) throw error;

    return data;
  }

  async findAllocationsByDepartments(departmentIds, filters = {}) {
    let query = supabase
      .from("department_slot_allocations")
      .select("*")
      .in("department_id", departmentIds)
      .order("created_at", { ascending: false });

    const filterColumns = [
      "faculty_id",
      "session_id",
      "semester_id",
      "day_id",
      "time_slot_id",
      "venue_id",
      "status",
    ];

    for (const column of filterColumns) {
      if (filters[column] !== undefined) {
        query = query.eq(column, filters[column]);
      }
    }

    const { data, error } = await query;

    if (error) throw error;

    return data;
  }

  async findAssignmentsByAllocationIds(allocationIds, filters = {}) {
    let query = supabase
      .from("department_course_assignments")
      .select("*")
      .in("allocation_id", allocationIds)
      .order("created_at", { ascending: false });

    const filterColumns = [
      "course_offering_id",
      "course_allocation_id",
      "assigned_by",
      "status",
    ];

    for (const column of filterColumns) {
      if (filters[column] !== undefined) {
        query = query.eq(column, filters[column]);
      }
    }

    const { data, error } = await query;

    if (error) throw error;

    return data;
  }

  async findCourseOfferingById(id) {
    const { data, error } = await supabase
      .from("course_offerings")
      .select(`
        id,
        course_id,
        session_id,
        semester_id,
        courses(
          id,
          department_id
        )
      `)
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async findCourseAllocationById(id) {
    const { data, error } = await supabase
      .from("course_allocations")
      .select("id, course_offering_id")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async createAssignment(payload) {
    const { data, error } = await supabase
      .from("department_course_assignments")
      .insert(payload)
      .select()
      .single();

    if (error) throw error;

    return data;
  }

  async findAssignments(filters = {}) {
    let query = supabase
      .from("department_course_assignments")
      .select("*")
      .order("created_at", { ascending: false });

    const filterColumns = [
      "allocation_id",
      "course_offering_id",
      "course_allocation_id",
      "assigned_by",
      "status",
    ];

    for (const column of filterColumns) {
      if (filters[column] !== undefined) {
        query = query.eq(column, filters[column]);
      }
    }

    const { data, error } = await query;

    if (error) throw error;

    return data;
  }

  async findAssignmentById(id) {
    const { data, error } = await supabase
      .from("department_course_assignments")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async updateAssignment(id, payload) {
    const { data, error } = await supabase
      .from("department_course_assignments")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return data;
  }

  async publishAssignment(id, publishedBy) {
    const { data, error } = await supabase.rpc(
      "publish_department_course_assignment",
      { p_assignment_id: id, p_published_by: publishedBy }
    );

    if (error) throw error;

    return data;
  }
}

module.exports = new DepartmentSchedulingRepository();
