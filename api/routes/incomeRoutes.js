const express = require('express');
const router = express.Router();

const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const incomeController = require('../controllers/incomeController');

// Freelancers only. The service filters by the caller's own id.
router.get(
  '/summary',
  requireAuth,
  requireRole('freelancer'),
  incomeController.getIncomeSummary
);

module.exports = router;

