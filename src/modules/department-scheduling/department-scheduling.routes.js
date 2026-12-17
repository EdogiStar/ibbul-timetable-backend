const express = require("express");

const controller = require("./department-scheduling.controller");
const authMiddleware = require("../../middleware/auth.middleware");

const router = express.Router();

const adminOnly = authMiddleware("SUPER_ADMIN");
const adminOrDepartmentOfficer = authMiddleware(
  "SUPER_ADMIN",
  "DEPARTMENT_OFFICER"
);

// Allocation routes. Department scoping and conflict validation are added
// in the allocation workflow phase.
router.post("/allocations", adminOnly, controller.createAllocation);
router.get(
  "/allocations",
  adminOrDepartmentOfficer,
  controller.getAllocations
);
router.get(
  "/allocations/:id",
  adminOrDepartmentOfficer,
  controller.getAllocationById
);
router.put("/allocations/:id", adminOnly, controller.updateAllocation);
router.delete("/allocations/:id", adminOnly, controller.cancelAllocation);

// Assignment routes. Department-specific access validation is added in the
// examiner workflow phase; role protection is established here.
router.post(
  "/assignments",
  adminOrDepartmentOfficer,
  controller.createAssignment
);
router.get(
  "/assignments",
  adminOrDepartmentOfficer,
  controller.getAssignments
);
router.get(
  "/assignments/:id",
  adminOrDepartmentOfficer,
  controller.getAssignmentById
);
router.put(
  "/assignments/:id",
  adminOrDepartmentOfficer,
  controller.updateAssignment
);
router.post(
  "/assignments/:id/confirm",
  adminOrDepartmentOfficer,
  controller.confirmAssignment
);
router.post(
  "/assignments/:id/publish",
  adminOnly,
  controller.publishAssignment
);

module.exports = router;
