const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const adminController = require('../controllers/adminController');
const router = express.Router();

// Every admin route needs a valid token AND the admin role. Applied once
// here so an endpoint added later can't accidentally skip it.
router.use(requireAuth, requireRole('admin'));

// GET /api/admin/users: guarded by the router.use(...) above, so no per-route
// auth is needed. Add the route here, don't create a second router.
router.get('/users', adminController.listUsers);

module.exports = router;

