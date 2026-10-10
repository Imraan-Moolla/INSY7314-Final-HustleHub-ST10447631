// admin controller: thin. Read req, call the service, shape the response.

const adminService = require('../services/adminService');

// Express 5 forwards errors from async handlers to errorHandler by itself,
// so there is deliberately no try/catch here.
async function listUsers(req, res) {
  const users = await adminService.listUsers();
  res.json({ success: true, count: users.length, users });
}

async function listTransactions(req, res) {
  const transactions = await adminService.listTransactions();
  res.json({ success: true, count: transactions.length, transactions });
}


async function deleteGig(req, res) {
  await adminService.deleteGig(req.params.id);
  res.json({ success: true, message: 'Gig deleted successfully' });
}

module.exports = { listUsers, listTransactions, deleteGig };


