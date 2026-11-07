// admin service: business logic. No req/res in here.

const User = require('../models/User');

const Gig = require('../models/Gig');
const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');

// Returns every user for the admin panel. passwordHash is select:false on the
// schema, so it is never loaded here, and toJSON() strips it again on the way
// out (two layers, so one mistake can't leak a hash).
// We return Mongoose documents (not .lean()) on purpose: lean skips toJSON,
// which would bring back _id and __v and break the response shape.
async function listUsers() {
  // newest first; limit(100) stops one request dumping an unbounded collection
  return User.find().sort({ createdAt: -1 }).limit(100);
}

async function listTransactions() {
  return Transaction.find()
    .sort({ createdAt: -1 })
    .populate('booking', 'gigTitle')
    .populate('client', 'fullName')
    .populate('freelancer', 'fullName')
    .limit(100);
}

// Admin moderation: delete ANY gig, regardless of owner. Deliberately no
// freelancer filter here (unlike gigService.deleteGig). The admin role is
// enforced by router.use(...) in adminRoutes, not in this function.
// Past bookings keep their gigTitle snapshot, so history survives.
// Returns the deleted gig so the audit trail can keep a snapshot of it.
async function deleteGig(gigId) {
  const gig = await Gig.findByIdAndDelete(gigId);
  if (!gig) throw new AppError(404, 'Gig not found');
  return gig;
}

// Admin unlock (ties feature 1 to feature 2): clears the lockout and the
// failed-attempt counter for one account. returnDocument 'before' returns the document as
// it was BEFORE the update, which tells us whether it was actually locked.
async function unlockUser(userId) {
  const before = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { failedLoginAttempts: 0, lockUntil: null } },
    { returnDocument: 'before' }
  ).select('+failedLoginAttempts +lockUntil');

  if (!before) throw new AppError(404, 'User not found');

  const wasLocked = Boolean(before.lockUntil && before.lockUntil.getTime() > Date.now());
  return { user: before.toJSON(), wasLocked, previousFailedAttempts: before.failedLoginAttempts || 0 };
}

module.exports = { listUsers, listTransactions, deleteGig, unlockUser };