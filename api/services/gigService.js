const Gig = require('../models/Gig');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');

/**
 * Gig service
 * -----------------------------------------------------------------------
 * Business logic for gigs. Takes plain data in, returns plain data out, or
 * throws an AppError. Knows nothing about req/res.
 *
 * Ownership rule: every write looks the gig up by _id AND freelancer, so a
 * gig that belongs to someone else behaves exactly like one that doesn't
 * exist (404). That stops people probing which IDs exist.
 *
 * History rule: a gig that has bookings can't be deleted, because bookings
 * and transactions point at it. The freelancer pauses it instead
 * (isActive: false), which hides it from browsing and blocks new bookings.
 *
 * Contact rule: the two parties on a booking can see each other's email.
 * A client who booked a gig gets the freelancer's email, and the gig's owner
 * gets the list of clients who booked it. Nobody else sees any email.
 */

// Browse: active gigs only, newest first, with the freelancer's name (not email).
async function listGigs({ page, limit }) {
    const filter = { isActive: true };

    const [gigs, total] = await Promise.all([
        Gig.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .populate('freelancer', 'fullName'),
        Gig.countDocuments(filter),
    ]);

    return {
        gigs: gigs.map((g) => g.toJSON()),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
}

// A freelancer's own gigs, including paused ones so they can resume them.
async function getMyGigs(freelancerId) {
    const gigs = await Gig.find({ freelancer: { $eq: String(freelancerId) } }).sort({ createdAt: -1 });
    return { gigs: gigs.map((g) => g.toJSON()) };
}

// Active gigs are visible to any logged-in user. A paused gig is only visible
// to its owner and to clients who already booked it.
async function getGig(gigId, userId) {
    const gig = await Gig.findById(gigId).populate('freelancer', 'fullName email');
    if (!gig) throw new AppError(404, 'Gig not found');

    // After populate, gig.freelancer is a document, so compare its _id.
    const isOwner = Boolean(gig.freelancer) && gig.freelancer._id.toString() === userId;
    const hasBooked = !isOwner && Boolean(await Booking.exists({ gig: gig._id, client: { $eq: String(userId) } }));

    if (!gig.isActive && !isOwner && !hasBooked) {
        throw new AppError(404, 'Gig not found');
    }

    const json = gig.toJSON();
    // Only clients with a booking on this gig may see the freelancer's email.
    if (!hasBooked && json.freelancer) delete json.freelancer.email;

    const result = { gig: json, hasBooked };

    // The owner also gets the clients who booked this gig, so they can contact them.
    if (isOwner) {
        const bookings = await Booking.find({ gig: gig._id })
            .sort({ createdAt: -1 })
            .select('client notes status createdAt')
            .populate('client', 'fullName email');
        result.bookings = bookings.map((b) => b.toJSON());
    }

    return result;
}

// The owner always comes from the verified token, never from the body.
async function createGig(freelancerId, data) {
    const gig = await Gig.create({ ...data, freelancer: freelancerId });
    return { gig: gig.toJSON() };
}

// $set with the already-whitelisted body. runValidators re-applies the schema
// rules, because update queries skip them by default. Pausing and resuming
// also go through here (isActive: false / true).
async function updateGig(gigId, freelancerId, data) {
    const gig = await Gig.findOneAndUpdate(
        { _id: { $eq: String(gigId) }, freelancer: { $eq: String(freelancerId) } },
        { $set: data },
        { new: true, runValidators: true }
    );

    if (!gig) throw new AppError(404, 'Gig not found');
    return { gig: gig.toJSON() };
}

async function deleteGig(gigId, freelancerId) {
    // Ownership first, so someone else's gig still looks like it doesn't exist.
    const gig = await Gig.findOne({ _id: { $eq: String(gigId) }, freelancer: { $eq: String(freelancerId) } });
    if (!gig) throw new AppError(404, 'Gig not found');

    // Bookings and transactions reference this gig, so deleting it would break
    // their history. Pausing keeps the records intact and stops new bookings.
    const hasBookings = await Booking.exists({ gig: gig._id });
    if (hasBookings) {
        throw new AppError(
            409,
            "This gig has bookings, so it can't be deleted. Pause it instead to stop new bookings."
        );
    }

    await gig.deleteOne();
    return {};
}

module.exports = { listGigs, getMyGigs, getGig, createGig, updateGig, deleteGig };