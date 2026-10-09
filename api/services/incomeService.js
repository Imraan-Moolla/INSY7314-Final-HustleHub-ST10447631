/**
 * Income service.
 * getIncomeSummary - total income, transaction count and a per-gig breakdown
 * for one freelancer. Part 3's tax estimate builds on this.
 * Takes plain data and throws AppError. Knows nothing about req/res.
 */

const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Booking = require('../models/Booking');

// Avoids floating point noise like 1499.9999999 in money totals.
const round2 = (n) => Math.round(n * 100) / 100;

async function getIncomeSummary(freelancerId) {
  const perGig = await Transaction.aggregate([
    // aggregate() does not auto-cast strings to ObjectIds like find() does,
    // so the id must be cast by hand or the match returns nothing.
    {
      $match: {
        freelancer: new mongoose.Types.ObjectId(freelancerId),
        status: 'completed',
      },
    },
    // gigTitle lives on the booking snapshot, so it survives gig deletion.
    {
      $lookup: {
        from: Booking.collection.name,
        localField: 'booking',
        foreignField: '_id',
        as: 'bookingDoc',
      },
    },
    { $unwind: '$bookingDoc' },
    {
      $group: {
        _id: '$gig',
        gigTitle: { $first: '$bookingDoc.gigTitle' },
        income: { $sum: '$amount' },
        transactionCount: { $sum: 1 },
      },
    },
    { $sort: { income: -1 } },
  ]);

  const breakdown = perGig.map((g) => ({
    gig: g._id.toString(),
    gigTitle: g.gigTitle,
    income: round2(g.income),
    transactionCount: g.transactionCount,
  }));

  const totalIncome = round2(breakdown.reduce((sum, g) => sum + g.income, 0));
  const transactionCount = breakdown.reduce((sum, g) => sum + g.transactionCount, 0);

  return {
    summary: {
      currency: 'ZAR',
      totalIncome,
      transactionCount,
      perGig: breakdown,
    },
  };
}

module.exports = { getIncomeSummary };
