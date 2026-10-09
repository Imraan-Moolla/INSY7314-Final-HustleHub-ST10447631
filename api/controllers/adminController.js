// admin controller: thin. Read req, call the service, shape the response.

const adminService = require('../services/adminService');

// Express 5 forwards errors from async handlers to errorHandler by itself,
// so there is deliberately no try/catch here.
async function listUsers(req, res) {
  const users = await adminService.listUsers();
  res.json({ success: true, count: users.length, users });
}

module.exports = { listUsers };

