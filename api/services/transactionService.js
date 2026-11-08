/**
 * Transaction service.
 * getMyTransactions - the caller's own transactions only.
 * A client sees transactions where they paid; a freelancer sees transactions
 * where they earned. The filter always uses the caller's id from the token.
 * Takes plain data and throws AppError. Knows nothing about req/res.
 */

const Transaction = require('../models/Transaction');
const AppError = require('../utils/AppError');

async function getMyTransactions({ userId, role }) {
  let filter;
  // String() forces a plain string (never an object) and $eq blocks operator injection.
  if (role === 'client') filter = { client: { $eq: String(userId) } };
  else if (role === 'freelancer') filter = { freelancer: { $eq: String(userId) } };
  else throw new AppError(403, 'You do not have permission to do this');

  // gigTitle comes from the booking snapshot, so it survives gig deletion.
  const transactions = await Transaction.find(filter)
    .sort({ createdAt: -1 })
    .populate('booking', 'gigTitle');

  return { transactions };
}

module.exports = { getMyTransactions };
