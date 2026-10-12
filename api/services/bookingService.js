/**
 * Booking service.
 * createBooking       - client books an active gig; also records the transaction.
 * getMyBookings       - bookings the caller made as a client.
 * getReceivedBookings - bookings made on the caller's gigs as a freelancer.
 * Takes plain data and throws AppError. Knows nothing about req/res.
 *
 * Contact rule: the two parties on a booking can see each other's name and
 * email so they can get in touch. Both lists are filtered by the caller's id,
 * so nobody else's email is ever returned, and the public gig list still only
 * exposes the freelancer's name.
 */

const Gig = require('../models/Gig');
const Booking = require('../models/Booking');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');

async function createBooking({ clientId, gigId, notes }) {
  // Inactive gigs can't be booked, so they look the same as a missing gig.
  const gig = await Gig.findOne({ _id: gigId, isActive: true });
  if (!gig) throw new AppError(404, 'Gig not found');

  // freelancer and gigTitle come from the database, never from the request.
  const booking = await Booking.create({
    gig: gig._id,
    gigTitle: gig.title,
    client: clientId,
    freelancer: gig.freelancer,
    notes: notes || '',
    status: 'confirmed',
  });

  try {
    // The amount is the gig price in the database, so the client can't choose it.
    const transaction = await Transaction.create({
      booking: booking._id,
      gig: gig._id,
      client: clientId,
      freelancer: gig.freelancer,
      amount: gig.price,
      currency: 'ZAR',
      status: 'completed',
    });

    return { booking, transaction };
  } catch (err) {
    // Undo the booking so a booking never exists without its transaction.
    // This avoids needing a replica-set transaction.
    await Booking.findByIdAndDelete(booking._id).catch(() => {});
    throw err;
  }
}

// Filters by the caller's id only, so users can't see each other's bookings.
// The client sees the freelancer they booked (name and email, nothing else).
async function getMyBookings(clientId) {
  const bookings = await Booking.find({ client: clientId })
    .sort({ createdAt: -1 })
    .populate('freelancer', 'fullName email');
  return { bookings };
}

// The freelancer sees the client who booked them (name and email, nothing else).
async function getReceivedBookings(freelancerId) {
  const bookings = await Booking.find({ freelancer: freelancerId })
    .sort({ createdAt: -1 })
    .populate('client', 'fullName email');
  return { bookings };
}

module.exports = { createBooking, getMyBookings, getReceivedBookings };