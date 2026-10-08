const mongoose = require('mongoose');

// Fixed list so a client can't invent categories. Exported so the validator
// and (via the API contract) the React dropdown use the same values.
const GIG_CATEGORIES = [
  'design',
  'writing',
  'development',
  'marketing',
  'video',
  'music',
  'tutoring',
  'other',
];

const gigSchema = new mongoose.Schema(
  {
    // Always set from req.user.id in the service, never from the request body.
    freelancer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, required: true, enum: GIG_CATEGORIES },
    // Price in ZAR. The booking copies this value into the transaction, so the
    // client can never choose what they pay.
    price: { type: Number, required: true, min: 1, max: 1000000 },
    // Inactive gigs are hidden from browsing and can't be booked.
    isActive: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Browsing lists active gigs newest first, so index for that query.
gigSchema.index({ isActive: 1, createdAt: -1 });

// Same response shape as User: id instead of _id, no Mongo internals.
gigSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Gig', gigSchema);
module.exports.GIG_CATEGORIES = GIG_CATEGORIES;


