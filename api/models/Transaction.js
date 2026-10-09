const mongoose = require('mongoose');

// Simulated payment, so a transaction is recorded as completed straight away.
const TRANSACTION_STATUSES = ['completed'];

const transactionSchema = new mongoose.Schema(
  {
    // One transaction per booking. Set in the service, never from the request body.
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    gig: { type: mongoose.Schema.Types.ObjectId, ref: 'Gig', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // The income summary groups by this field, so index it.
    freelancer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Copied from the gig price in the database at booking time, so the client
    // can never choose what they pay and later price changes don't rewrite history.
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'ZAR', enum: ['ZAR'] },
    status: { type: String, enum: TRANSACTION_STATUSES, default: 'completed' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Same response shape as User, Gig and Booking: id instead of _id, no Mongo internals.
transactionSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Transaction', transactionSchema);
module.exports.TRANSACTION_STATUSES = TRANSACTION_STATUSES;

