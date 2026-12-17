const repository = require("./department-scheduling.repository");
const service = require("./department-scheduling.service");
const controller = require("./department-scheduling.controller");
const routes = require("./department-scheduling.routes");

module.exports = {
  repository,
  service,
  controller,
  routes,
};
