const Joi = require("joi");

const allocationFields = {
  department_id: Joi.string().uuid(),
  faculty_id: Joi.string().uuid(),
  session_id: Joi.string().uuid(),
  semester_id: Joi.string().uuid(),
  day_id: Joi.string().uuid(),
  time_slot_id: Joi.string().uuid(),
  venue_id: Joi.string().uuid(),
  status: Joi.string().valid("AVAILABLE", "ASSIGNED", "CANCELLED"),
};

const assignmentFields = {
  allocation_id: Joi.string().uuid(),
  course_offering_id: Joi.string().uuid(),
  course_allocation_id: Joi.string().uuid().allow(null),
  status: Joi.string().valid("DRAFT", "CONFIRMED", "CANCELLED"),
};

const createAllocationSchema = Joi.object({
  ...allocationFields,
  department_id: allocationFields.department_id.required(),
  faculty_id: allocationFields.faculty_id.required(),
  session_id: allocationFields.session_id.required(),
  semester_id: allocationFields.semester_id.required(),
  day_id: allocationFields.day_id.required(),
  time_slot_id: allocationFields.time_slot_id.required(),
  venue_id: allocationFields.venue_id.required(),
  status: allocationFields.status.default("AVAILABLE"),
});

const updateAllocationSchema = Joi.object(allocationFields).min(1);

const createAssignmentSchema = Joi.object({
  ...assignmentFields,
  allocation_id: assignmentFields.allocation_id.required(),
  course_offering_id: assignmentFields.course_offering_id.required(),
  status: assignmentFields.status.default("DRAFT"),
});

const updateAssignmentSchema = Joi.object(assignmentFields).min(1);

module.exports = {
  createAllocationSchema,
  updateAllocationSchema,
  createAssignmentSchema,
  updateAssignmentSchema,
};
