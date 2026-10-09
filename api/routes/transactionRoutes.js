const express = require('express');
const router = express.Router();

const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const transactionController = require('../controllers/transactionController');

// Clients and freelancers only. Admins use /api/admin/transactions instead.
// The service filters by the caller's own id and role.
router.get(
  '/mine',
  requireAuth,
  requireRole('client', 'freelancer'),
  transactionController.getMyTransactions
);

module.exports = router;

