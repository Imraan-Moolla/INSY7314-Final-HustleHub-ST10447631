const bookingService = require('../services/bookingService');

// POST /api/bookings - client books a gig. clientId comes from the token only.
const createBooking = async (req, res, next) => {
  try {
    const result = await bookingService.createBooking({
      clientId: req.user.id,
      gigId: req.body.gigId,
      notes: req.body.notes,
    });
    res.status(201).json({ success: true, message: 'Booking confirmed', ...result });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/mine - bookings the client made.
const getMyBookings = async (req, res, next) => {
  try {
    const result = await bookingService.getMyBookings(req.user.id);
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/received - bookings made on the freelancer's gigs.
const getReceivedBookings = async (req, res, next) => {
  try {
    const result = await bookingService.getReceivedBookings(req.user.id);
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

module.exports = { createBooking, getMyBookings, getReceivedBookings };

