const mongoose = require('mongoose');

// Simulated payment, so a booking is confirmed straight away.
// Kept as a list so Part 3 can add states (e.g. 'cancelled') without a rewrite.
const BOOKING_STATUSES = ['confirmed'];

const bookingSchema = new mongoose.Schema(
  {
    // Always set in the service, never from the request body.
    gig: { type: mongoose.Schema.Types.ObjectId, ref: 'Gig', required: true },
    // Snapshot of the title so booking history survives the gig being deleted.
    gigTitle: { type: String, required: true, trim: true },
    // Taken from req.user.id.
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Taken from the gig in the database, not from the client.
    freelancer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: BOOKING_STATUSES, default: 'confirmed' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Same response shape as User and Gig: id instead of _id, no Mongo internals.
bookingSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Booking', bookingSchema);
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;

