/**
 * Income service.
 * getIncomeSummary - total income, transaction count and a per-gig breakdown
 * for one freelancer, plus a SARS tax estimate for the current tax year.
 * Takes plain data and throws AppError. Knows nothing about req/res.
 */

const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Booking = require('../models/Booking');

const { calculateTax, TAX_BRACKETS } = require('./taxService');
const { getTaxYearPeriod } = require('../utils/taxYear');

// Avoids floating point noise like 1499.9999999 in money totals.
const round2 = (n) => Math.round(n * 100) / 100;

async function aggregatePerGig(freelancerId, period) {
  const match = {
    freelancer: new mongoose.Types.ObjectId(freelancerId),
    status: 'completed',
  };

  // Optional tax-year window. No period means every completed transaction.
  if (period) {
    match.createdAt = { $gte: period.start, $lt: period.end };
  }

  const perGig = await Transaction.aggregate([
    // aggregate() does not auto-cast strings to ObjectIds like find() does,
    // so the id must be cast by hand or the match returns nothing.
    { $match: match },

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

  return perGig.map((g) => ({
    gig: g._id.toString(),
    gigTitle: g.gigTitle,
    income: round2(g.income),
    transactionCount: g.transactionCount,
  }));
}

async function getIncomeSummary(freelancerId) {
  const period = getTaxYearPeriod();

  // Two aggregations: lifetime for the dashboard, tax-year for the estimate.
  const [breakdown, taxYearBreakdown] = await Promise.all([
    aggregatePerGig(freelancerId),
    aggregatePerGig(freelancerId, period),
  ]);

  const totalIncome = round2(breakdown.reduce((sum, g) => sum + g.income, 0));
  const transactionCount = breakdown.reduce((sum, g) => sum + g.transactionCount, 0);

  const taxYearIncome = round2(
    taxYearBreakdown.reduce((sum, g) => sum + g.income, 0)
  );
  const taxYearTransactionCount = taxYearBreakdown.reduce(
    (sum, g) => sum + g.transactionCount,
    0
  );

  // SARS table applied to this tax year only. The platform does not collect
  // date of birth, so the primary (under 65) rebate is used.
  const tax = calculateTax(taxYearIncome);

  return {
    summary: {
      currency: 'ZAR',
      totalIncome,
      transactionCount,
      perGig: breakdown,
    },
    tax: {
      currency: 'ZAR',
      taxYear: tax.taxYear,
      periodStart: period.start.toISOString(),
      periodEnd: period.end.toISOString(),
      grossIncome: tax.grossIncome,
      estimatedTax: tax.estimatedTax,
      netIncome: tax.netIncome,
      marginalRate: tax.marginalRate,
      effectiveRate: tax.effectiveRate,
      taxBeforeRebates: tax.taxBeforeRebates,
      rebate: tax.rebate,
      taxThreshold: tax.taxThreshold,
      belowThreshold: tax.belowThreshold,
      transactionCount: taxYearTransactionCount,
      brackets: TAX_BRACKETS.map((b) => ({
        lowerBound: b.lowerBound,
        upperBound: Number.isFinite(b.upperBound) ? b.upperBound : null,
        baseAmount: b.baseAmount,
        rate: b.rate,
      })),
      disclaimer:
        'Estimate only. Based on gross HustleHub+ earnings for this tax year, ' +
        'before business expense deductions, retirement contributions or any ' +
        'income earned elsewhere. Not tax advice.',
    },
  };
}

module.exports = { getIncomeSummary };