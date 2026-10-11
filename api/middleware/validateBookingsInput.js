/**
 * Booking input validation middleware.
 * validateCreateBooking - gigId is required, notes is optional (max 500 chars).
 * The body is rebuilt from whitelisted fields only, so client, freelancer,
 * amount, status and anything else a client sends is dropped here.
 * The price is never read from the request: the service takes it from the gig.
 */

const MAX_NOTES = 500;

const validateCreateBooking = (req, res, next) => {
  const { gigId, notes } = req.body || {};

  if (gigId === undefined || gigId === null || gigId === '') {
    return res.status(400).json({ success: false, message: 'Gig ID is required' });
  }

  // A regex rather than mongoose.isValidObjectId, because that function also
  // accepts any 12-character string. typeof first stops objects like
  // { "$ne": null } reaching the query.
  if (typeof gigId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(gigId)) {
    return res.status(400).json({ success: false, message: 'Invalid gig ID' });
  }

  if (notes !== undefined) {
    if (typeof notes !== 'string') {
      return res.status(400).json({ success: false, message: 'Notes must be text' });
    }
    if (notes.trim().length > MAX_NOTES) {
      return res.status(400).json({
        success: false,
        message: `Notes must be at most ${MAX_NOTES} characters`
      });
    }
  }

  req.body = { gigId };
  if (notes !== undefined) req.body.notes = notes.trim();
  next();
};

module.exports = { validateCreateBooking };