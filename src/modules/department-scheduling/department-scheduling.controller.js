const service = require("./department-scheduling.service");
const {
  createAllocationSchema,
  updateAllocationSchema,
  createAssignmentSchema,
  updateAssignmentSchema,
} = require("./department-scheduling.validation");

const ApiResponse = require("../../utils/ApiResponse");
const asyncHandler = require("../../utils/asyncHandler");

function validate(schema, payload) {
  const { error, value } = schema.validate(payload);

  if (error) {
    return {
      error: error.details[0].message,
    };
  }

  return { value };
}

exports.createAllocation = asyncHandler(async (req, res) => {
  const result = validate(createAllocationSchema, req.body);

  if (result.error) {
    return res.status(400).json({ success: false, message: result.error });
  }

  const allocation = await service.createAllocation({
    ...result.value,
    allocated_by: req.user.id,
  });

  return ApiResponse.created(
    res,
    allocation,
    "Department slot allocation created successfully."
  );
});

exports.getAllocations = asyncHandler(async (req, res) => {
  const allocations = await service.getAllocations(req.query, req.user);

  return ApiResponse.success(
    res,
    allocations,
    "Department slot allocations retrieved successfully."
  );
});

exports.getAllocationById = asyncHandler(async (req, res) => {
  const allocation = await service.getAllocationById(
    req.params.id,
    req.user
  );

  return ApiResponse.success(
    res,
    allocation,
    "Department slot allocation retrieved successfully."
  );
});

exports.updateAllocation = asyncHandler(async (req, res) => {
  const result = validate(updateAllocationSchema, req.body);

  if (result.error) {
    return res.status(400).json({ success: false, message: result.error });
  }

  const allocation = await service.updateAllocation(
    req.params.id,
    result.value
  );

  return ApiResponse.success(
    res,
    allocation,
    "Department slot allocation updated successfully."
  );
});

exports.cancelAllocation = asyncHandler(async (req, res) => {
  const allocation = await service.cancelAllocation(req.params.id);

  return ApiResponse.success(
    res,
    allocation,
    "Department slot allocation cancelled successfully."
  );
});

exports.createAssignment = asyncHandler(async (req, res) => {
  const result = validate(createAssignmentSchema, req.body);

  if (result.error) {
    return res.status(400).json({ success: false, message: result.error });
  }

  const assignment = await service.createAssignment({
    ...result.value,
    assigned_by: req.user.id,
  }, req.user);

  return ApiResponse.created(
    res,
    assignment,
    "Department course assignment created successfully."
  );
});

exports.getAssignments = asyncHandler(async (req, res) => {
  const assignments = await service.getAssignments(req.query, req.user);

  return ApiResponse.success(
    res,
    assignments,
    "Department course assignments retrieved successfully."
  );
});

exports.getAssignmentById = asyncHandler(async (req, res) => {
  const assignment = await service.getAssignmentById(
    req.params.id,
    req.user
  );

  return ApiResponse.success(
    res,
    assignment,
    "Department course assignment retrieved successfully."
  );
});

exports.updateAssignment = asyncHandler(async (req, res) => {
  const result = validate(updateAssignmentSchema, req.body);

  if (result.error) {
    return res.status(400).json({ success: false, message: result.error });
  }

  const assignment = await service.updateAssignment(
    req.params.id,
    result.value,
    req.user
  );

  return ApiResponse.success(
    res,
    assignment,
    "Department course assignment updated successfully."
  );
});

exports.confirmAssignment = asyncHandler(async (req, res) => {
  const assignment = await service.confirmAssignment(req.params.id, req.user);

  return ApiResponse.success(
    res,
    assignment,
    "Department course assignment confirmed successfully."
  );
});

exports.publishAssignment = asyncHandler(async (req, res) => {
  const publication = await service.publishAssignment(req.params.id, req.user);

  return ApiResponse.created(
    res,
    publication,
    "Department course assignment published successfully."
  );
});
