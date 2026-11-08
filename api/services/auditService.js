// audit service: writes and reads the admin audit trail. No req/res in here.

const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

/**
 * Records one audit entry.
 *
 * Writing the audit entry must never break the action it describes, so a
 * failed write is caught and logged as an error (which also reaches Grafana)
 * instead of turning the admin's request into a 500.
 *
 * Every entry is mirrored to the Winston logger as event "audit.<action>".
 * The database copy is what the admin endpoint reads; the log copy is the
 * one an attacker with database access cannot quietly remove.
 */
async function record({
  action,
  actorId = null,
  actorRole = 'admin',
  targetType = null,
  targetId = null,
  ip = null,
  details = {},
}) {
  try {
    const entry = await AuditLog.create({ action, actor: actorId, actorRole, targetType, targetId, ip, details });

    logger.info('Audit event recorded', {
      event: `audit.${action}`,
      // entry? : Sonar flags that create() could hand back nothing; logging must never throw
      auditId: entry?.id,
      actorId: actorId ? String(actorId) : null,
      actorRole,
      targetType,
      targetId: targetId ? String(targetId) : null,
      ip,
      details,
    });
  } catch (err) {
    logger.error('Failed to write audit log entry', {
      event: 'audit.write_failed',
      action,
      error: err.message,
    });
  }
}

/**
 * Newest-first page of audit entries, optionally filtered by action.
 * page and limit arrive already validated and capped by validateAuditQuery.
 */
async function listEntries({ page, limit, action }) {
  const filter = action ? { action: { $eq: String(action) } } : {};

  const [entries, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      // names only, the same data-minimisation rule as the transactions list
      .populate('actor', 'fullName'),
    AuditLog.countDocuments(filter),
  ]);

  return { entries, page, limit, total, totalPages: Math.ceil(total / limit) };
}

module.exports = { record, listEntries };