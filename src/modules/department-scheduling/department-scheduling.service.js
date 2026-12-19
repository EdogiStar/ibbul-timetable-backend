const repository = require("./department-scheduling.repository");
const ApiError = require("../../utils/ApiError");

class DepartmentSchedulingService {
  async createAllocation(payload) {
    await this.validateAllocation(payload);

    return repository.createAllocation(payload);
  }

  async getAllocations(filters = {}, actor = null) {
    if (actor?.role === "DEPARTMENT_OFFICER") {
      const departmentIds = await this.getExaminerDepartmentIds(actor.id);

      return repository.findAllocationsByDepartments(departmentIds, filters);
    }

    return repository.findAllocations(filters);
  }

  async getAllocationById(id, actor = null) {
    const allocation = await repository.findAllocationById(id);

    if (!allocation) {
      throw new Error("Department slot allocation not found.");
    }

    await this.assertAllocationAccess(allocation, actor);

    return allocation;
  }

  async updateAllocation(id, payload) {
    const currentAllocation = await this.getAllocationById(id);

    if (currentAllocation.status === "CANCELLED") {
      throw new ApiError(
        "A cancelled department slot allocation cannot be updated.",
        400
      );
    }

    if (["ASSIGNED", "PUBLISHED"].includes(currentAllocation.status)) {
      throw new ApiError(
        "An allocation with an assigned or published course cannot be updated.",
        409
      );
    }

    if (payload.status === "CANCELLED") {
      return this.cancelAllocation(id);
    }

    const nextAllocation = {
      ...currentAllocation,
      ...payload,
    };

    await this.validateAllocation(nextAllocation, id);

    return repository.updateAllocation(id, payload);
  }

  async cancelAllocation(id) {
    const allocation = await this.getAllocationById(id);

    if (allocation.status === "CANCELLED") {
      return allocation;
    }

    if (allocation.status === "PUBLISHED") {
      throw new ApiError(
        "A published department slot allocation cannot be cancelled.",
        409
      );
    }

    const activeAssignment =
      await repository.findActiveAssignmentByAllocationId(id);

    if (activeAssignment) {
      throw new ApiError(
        "A department slot allocation with an active course assignment cannot be cancelled.",
        409
      );
    }

    return repository.updateAllocation(id, {
      status: "CANCELLED",
    });
  }

  async validateAllocation(payload, excludeId = null) {
    const department = await repository.findDepartmentById(
      payload.department_id
    );

    if (!department) {
      throw new ApiError("Department not found.", 404);
    }

    if (department.faculty_id !== payload.faculty_id) {
      throw new ApiError(
        "The selected department does not belong to the selected faculty.",
        400
      );
    }

    const venue = await repository.findVenueById(payload.venue_id);

    if (!venue) {
      throw new ApiError("Venue not found.", 404);
    }

    // if (!venue.is_active) {
    //   throw new ApiError("The selected venue is not active.", 400);
    // }

    const facultyOwnsVenue = venue.faculty_id === payload.faculty_id;
    const hasExplicitPermission = Boolean(
      await repository.findVenuePermission(
        payload.venue_id,
        payload.faculty_id
      )
    );

    // if (!venue.is_shared && !facultyOwnsVenue && !hasExplicitPermission) {
    //   throw new ApiError(
    //     "The selected faculty does not have permission to use this venue.",
    //     403
    //   );
    // }

    const allocationConflict =
      await repository.findAllocationConflict(payload, excludeId);

    if (allocationConflict) {
      throw new ApiError(
        "The venue is already allocated for this day and time slot.",
        409
      );
    }

    const timetableConflict =
      await repository.findTimetableConflict(payload);

    if (timetableConflict) {
      throw new ApiError(
        "The venue is already occupied in the existing timetable for this day and time slot.",
        409
      );
    }
  }

  async createAssignment(payload, actor) {
    const allocation = await repository.findAllocationById(
      payload.allocation_id
    );

    if (!allocation) {
      throw new ApiError("Department slot allocation not found.", 404);
    }

    await this.assertAllocationAccess(allocation, actor);
    await this.validateAssignment(payload, allocation);

    const assignment = await repository.createAssignment({
      allocation_id: payload.allocation_id,
      course_offering_id: payload.course_offering_id,
      course_allocation_id: payload.course_allocation_id || null,
      assigned_by: actor.id,
      status: "DRAFT",
    });

    await repository.updateAllocation(allocation.id, {
      status: "ASSIGNED",
    });

    return assignment;
  }

  async getAssignments(filters = {}, actor = null) {
    if (actor?.role === "DEPARTMENT_OFFICER") {
      const departmentIds = await this.getExaminerDepartmentIds(actor.id);
      const allocations =
        await repository.findAllocationsByDepartments(departmentIds);
      const allocationIds = allocations.map((allocation) => allocation.id);

      if (allocationIds.length === 0) {
        return [];
      }

      return repository.findAssignmentsByAllocationIds(
        allocationIds,
        filters
      );
    }

    return repository.findAssignments(filters);
  }

  async getAssignmentById(id, actor = null) {
    const assignment = await repository.findAssignmentById(id);

    if (!assignment) {
      throw new Error("Department course assignment not found.");
    }

    const allocation = await this.getAllocationById(
      assignment.allocation_id,
      actor
    );

    return {
      ...assignment,
      allocation,
    };
  }

  async updateAssignment(id, payload, actor) {
    const currentAssignment = await repository.findAssignmentById(id);

    if (!currentAssignment) {
      throw new ApiError("Department course assignment not found.", 404);
    }

    const allocation = await this.getAllocationById(
      currentAssignment.allocation_id,
      actor
    );

    if (payload.status === "CONFIRMED") {
      throw new ApiError(
        "Assignment confirmation is handled by the publication phase.",
        400
      );
    }

    if (payload.status === "PUBLISHED") {
      throw new ApiError(
        "Assignment publication is handled by the publication action.",
        400
      );
    }

    if (currentAssignment.status === "PUBLISHED") {
      throw new ApiError(
        "A published assignment cannot be changed.",
        409
      );
    }

    const nextAssignment = {
      ...currentAssignment,
      ...payload,
    };

    if (nextAssignment.status !== "CANCELLED") {
      await this.validateAssignment(nextAssignment, allocation, id);
    }

    const assignment = await repository.updateAssignment(id, payload);

    if (nextAssignment.status === "CANCELLED") {
      await repository.updateAllocation(allocation.id, {
        status: "AVAILABLE",
      });
    }

    return assignment;
  }

  async confirmAssignment(id, actor) {
    const assignment = await repository.findAssignmentById(id);

    if (!assignment) {
      throw new ApiError("Department course assignment not found.", 404);
    }

    const allocation = await this.getAllocationById(assignment.allocation_id, actor);

    if (assignment.status === "PUBLISHED") {
      throw new ApiError("This assignment has already been published.", 409);
    }

    if (assignment.status === "CANCELLED") {
      throw new ApiError("A cancelled assignment cannot be confirmed.", 400);
    }

    await this.validateAssignment(assignment, allocation, id);

    return repository.updateAssignment(id, { status: "CONFIRMED" });
  }

  async publishAssignment(id, actor) {
    const assignment = await repository.findAssignmentById(id);

    if (!assignment) {
      throw new ApiError("Department course assignment not found.", 404);
    }

    const allocation = await this.getAllocationById(assignment.allocation_id, actor);

    if (assignment.status === "PUBLISHED") {
      throw new ApiError("This assignment has already been published.", 409);
    }

    if (assignment.status !== "CONFIRMED") {
      throw new ApiError("Confirm the assignment before publishing it.", 400);
    }

    if (!assignment.course_allocation_id) {
      throw new ApiError("A lecturer allocation is required before publication.", 400);
    }

    // Re-run application-level checks immediately before entering the DB
    // transaction. The SQL function repeats the race-sensitive checks while
    // holding row locks.
    await this.validateAllocation(allocation, allocation.id);
    await this.validateAssignment(assignment, allocation, assignment.id);

    return repository.publishAssignment(id, actor.id);
  }

  async getExaminerDepartmentIds(userId) {
    const assignments = await repository.findActiveDepartmentAssignments(
      userId
    );
    const departmentIds = assignments.map(
      (assignment) => assignment.department_id
    );

    if (departmentIds.length === 0) {
      throw new ApiError(
        "You are not assigned to an active department.",
        403
      );
    }

    return departmentIds;
  }

  async assertAllocationAccess(allocation, actor) {
    if (!actor || actor.role !== "DEPARTMENT_OFFICER") {
      return;
    }

    const departmentIds = await this.getExaminerDepartmentIds(actor.id);

    if (!departmentIds.includes(allocation.department_id)) {
      throw new ApiError(
        "You do not have access to this department allocation.",
        403
      );
    }
  }

  async validateAssignment(payload, allocation, excludeId = null) {
    if (allocation.status === "CANCELLED") {
      throw new ApiError(
        "A course cannot be assigned to a cancelled allocation.",
        400
      );
    }

    if (allocation.status === "ASSIGNED" && !excludeId) {
      throw new ApiError(
        "This allocation already has a course assignment.",
        409
      );
    }

    const offering = await repository.findCourseOfferingById(
      payload.course_offering_id
    );

    if (!offering) {
      throw new ApiError("Course offering not found.", 404);
    }

    if (offering.courses?.department_id !== allocation.department_id) {
      throw new ApiError(
        "The selected course does not belong to the allocation department.",
        403
      );
    }

    if (
      offering.session_id !== allocation.session_id ||
      offering.semester_id !== allocation.semester_id
    ) {
      throw new ApiError(
        "The course offering does not belong to the allocation session and semester.",
        400
      );
    }

    if (payload.course_allocation_id) {
      const courseAllocation =
        await repository.findCourseAllocationById(
          payload.course_allocation_id
        );

      if (!courseAllocation) {
        throw new ApiError("Course allocation not found.", 404);
      }

      if (courseAllocation.course_offering_id !== payload.course_offering_id) {
        throw new ApiError(
          "The selected lecturer allocation does not belong to the course offering.",
          400
        );
      }
    }

    const duplicate =
      await repository.findActiveAssignmentByCourseOfferingId(
        payload.course_offering_id,
        excludeId
      );

    if (duplicate) {
      throw new ApiError(
        "This course offering is already assigned to an active department slot.",
        409
      );
    }
  }
}

module.exports = new DepartmentSchedulingService();
