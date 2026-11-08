// admin controller: thin. Read req, call the service, shape the response.
// Every admin action is written to the audit trail (Part 3 security feature 2)
// only AFTER the service call succeeds, so the trail records what really happened.

const adminService = require('../services/adminService');
const auditService = require('../services/auditService');

// who is acting and from where, taken from the verified token, never the body

function auditContext(req) {
  return { actorId: req.user.id, actorRole: "admin", ip: req.ip};
}

// Express 5 forwards errors from async handlers to errorHandler by itself,
// so there is deliberately no try/catch here.

async function listUsers(req, res) {
  const users =await adminService.listUsers();
  await auditService.record({ ...auditContext(req), action: 'admin.users_viewed',
    details: { count: users.length } });
  // users must stay in the response: the documented contract is { success, count, users }
  // and the admin Newman suite checks it
  res.json({ success: true, count: users.length, users });
}

async function listTransactions(req, res) {
  const transactions = await adminService.listTransactions();
  await auditService.record({ ...auditContext(req), action: 'admin.transactions_viewed',
    details: { count: transactions.length } 
  });
  res.json({ success: true, count: transactions.length, transactions });
}
  
async function deleteGig(req, res) {
  const gig = await adminService.deleteGig(req.params.id);
  await auditService.record({
    ...auditContext(req),
    action: 'admin.gig_deleted',
    targetType: 'gig',
    targetId: gig._id,
    // snapshot, because the gig itself no longer exists after this
    details: { title: gig.title, freelancer: gig.freelancer ? String(gig.freelancer) : null },
  });
  res.json({ success: true, message: 'Gig deleted successfully' });
}
 
// POST /api/admin/users/:id/unlock
async function unlockUser(req, res) {
  const { user, wasLocked, previousFailedAttempts } = await adminService.unlockUser(req.params.id);
  await auditService.record({
    ...auditContext(req),
    action: 'admin.user_unlocked',
    targetType: 'user',
    targetId: user.id,
    details: { wasLocked, previousFailedAttempts },
  });
  res.json({
    success: true,
    message: wasLocked ? 'Account unlocked' : 'Account was not locked. Failed-attempt counter reset',
    user,
  });
}
 
// GET /api/admin/audit?page=&limit=&action=
// req.auditQuery is set by validateAuditQuery (already checked and capped)
async function listAudit(req, res) {
  const result = await auditService.listEntries(req.auditQuery);
  await auditService.record({
    ...auditContext(req),
    action: 'admin.audit_viewed',
    details: { page: result.page, action: req.auditQuery.action || null },
  });
  res.json({ success: true, count: result.entries.length, ...result });
}
 
module.exports = { listUsers, listTransactions, deleteGig, unlockUser, listAudit };
 