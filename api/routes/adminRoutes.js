const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { validateGigId } = require('../middleware/validateGigInput');
const { validateUserId, validateAuditQuery } = require('../middleware/validateAdminInput');
const adminController = require('../controllers/adminController');
const router = express.Router();

// Every admin route needs a valid token AND the admin role. Applied once
// here so an endpoint added later can't accidentally skip it.
router.use(requireAuth, requireRole('admin'));

// GET /api/admin/users: guarded by the router.use(...) above, so no per-route
// auth is needed. Add the route here, don't create a second router.
router.get('/users', adminController.listUsers);

router.get('/transactions', adminController.listTransactions);

// Reuses LF's ID check so a malformed id gets a 400, not a Mongoose error.
router.delete('/gigs/:id', validateGigId, adminController.deleteGig);

// Part 3 security features.
// Unlock an account that the lockout feature has locked (audited).
router.post('/users/:id/unlock', validateUserId, adminController.unlockUser);

// Read the audit trail: newest first, paginated, optional ?action= filter.
router.get('/audit', validateAuditQuery, adminController.listAudit);

module.exports = router;