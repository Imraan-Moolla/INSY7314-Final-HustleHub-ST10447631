const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const router = express.Router();

// Every admin route needs a valid token AND the admin role. Applied once
// here so an endpoint added later can't accidentally skip it.
router.use(requireAuth, requireRole('admin'));

// admin endpoints go here. Middleware order: requireAuth, requireRole(...), validation, controller.

module.exports = router;

