const mongoose = require('mongoose');

/**
 * AuditLog (Part 3 security feature 2: admin audit trail)
 * -----------------------------------------------------------------------
 * One document per security-relevant event: every admin action, plus
 * account lockouts. It answers "who did what, to what, when, and from
 * where" after the fact.
 *
 * The collection is append-only at application level: the hooks at the
 * bottom of this file reject every update and delete, and no route exists
 * to change or remove an entry. Every entry is also sent to the Winston
 * logger (and on to Grafana), so a copy survives outside the database.
 */

// The fixed list of actions. An enum stops a typo silently creating a new,
// unsearchable action name, and the admin filter is validated against it.
const AUDIT_ACTIONS = [
  'auth.account_locked',
  'admin.users_viewed',
  'admin.transactions_viewed',
  'admin.gig_deleted',
  'admin.user_unlocked',
  'admin.audit_viewed',
];

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    // null when the system itself acted (an automatic lockout has no admin)
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, enum: ['admin', 'system'], required: true },
    targetType: { type: String, enum: ['user', 'gig', null], default: null },
    targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
    ip: { type: String, default: null },
    // small, non-sensitive context only (counts, a gig title snapshot)
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

// newest-first listing, and the filter by action, both use an index
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

auditLogSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});

// ---- append-only enforcement -------------------------------------------
async function rejectChange() {
  throw new Error('Audit log entries are append-only and cannot be changed or deleted');
}

[
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
].forEach((op) => auditLogSchema.pre(op, rejectChange));

// save() is allowed for new entries only; re-saving an existing one is an edit
auditLogSchema.pre('save', async function rejectResave() {
  if (!this.isNew) await rejectChange();
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
module.exports.AUDIT_ACTIONS = AUDIT_ACTIONS;