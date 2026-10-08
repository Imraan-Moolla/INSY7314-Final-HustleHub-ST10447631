const Gig = require('../models/Gig');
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

// A freelancer's own gigs, including inactive ones so they can reactivate them.
async function getMyGigs(freelancerId) {
    const gigs = await Gig.find({ freelancer: freelancerId }).sort({ createdAt: -1 });
    return { gigs: gigs.map((g) => g.toJSON()) };
}

// Inactive gigs are only visible to their owner; everyone else gets a 404.
async function getGig(gigId, userId) {
    const gig = await Gig.findById(gigId).populate('freelancer', 'fullName');

    // After populate, gig.freelancer is a document, so compare its _id.
    const isOwner = gig && gig.freelancer && gig.freelancer._id.toString() === userId;

    if (!gig || (!gig.isActive && !isOwner)) {
        throw new AppError(404, 'Gig not found');
    }

    return { gig: gig.toJSON() };
}

// The owner always comes from the verified token, never from the body.
async function createGig(freelancerId, data) {
    const gig = await Gig.create({ ...data, freelancer: freelancerId });
    return { gig: gig.toJSON() };
}

// $set with the already-whitelisted body. runValidators re-applies the schema
// rules, because update queries skip them by default.
async function updateGig(gigId, freelancerId, data) {
    const gig = await Gig.findOneAndUpdate(
        { _id: gigId, freelancer: freelancerId },
        { $set: data },
        { new: true, runValidators: true }
    );

    if (!gig) throw new AppError(404, 'Gig not found');
    return { gig: gig.toJSON() };
}

async function deleteGig(gigId, freelancerId) {
    const gig = await Gig.findOneAndDelete({ _id: gigId, freelancer: freelancerId });
    if (!gig) throw new AppError(404, 'Gig not found');
    return {};
}

module.exports = { listGigs, getMyGigs, getGig, createGig, updateGig, deleteGig };
