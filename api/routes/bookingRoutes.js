const express = require('express');
const router = express.Router();

const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { bookingLimiter } = require('../middleware/rateLimiter');
const { validateCreateBooking } = require('../middleware/validateBookingsInput');
const bookingController = require('../controllers/bookingController');

// Order: limiter, then auth, then role, then validation, then controller.
router.post(
  '/',
  bookingLimiter,
  requireAuth,
  requireRole('client'),
  validateCreateBooking,
  bookingController.createBooking
);

router.get('/mine', requireAuth, requireRole('client'), bookingController.getMyBookings);

router.get('/received', requireAuth, requireRole('freelancer'), bookingController.getReceivedBookings);

module.exports = router;
