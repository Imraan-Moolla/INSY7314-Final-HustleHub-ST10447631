// Validators for the Part 3 admin endpoints (unlock + audit trail).
// Same rules as the rest of the API: reject bad input before the database
// is touched, and answer with the standard { success: false, message } 400.

const AppError = require('../utils/AppError');
const { AUDIT_ACTIONS } = require('../models/AuditLog');

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const MAX_PAGE = 1000;
const ALLOWED_QUERY_KEYS = new Set(['page', 'limit', 'action']);

// :id must be a strict 24-character hex ObjectId
function validateUserId(req, res, next) {
  if (typeof req.params.id !== 'string' || !OBJECT_ID.test(req.params.id)) {
    return next(new AppError(400, 'Invalid user ID'));
  }
  next();
}

// whole number between 1 and max, sent as a single string (not ?page=1&page=2)
function parseWholeNumber(value, max) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= max ? n : null;
}

// GET /api/admin/audit?page=&limit=&action=
// The checked values go on req.auditQuery (Express 5 makes req.query read-only).
function validateAuditQuery(req, res, next) {
  const query = req.query || {};

  const unknown = Object.keys(query).filter((key) => !ALLOWED_QUERY_KEYS.has(key));
  if (unknown.length > 0) {
    return next(new AppError(400, 'Unknown query parameter'));
  }

  let page = 1;
  if (query.page !== undefined) {
    page = parseWholeNumber(query.page, MAX_PAGE);
    if (page === null) return next(new AppError(400, `page must be a whole number from 1 to ${MAX_PAGE}`));
  }

  let limit = DEFAULT_LIMIT;
  if (query.limit !== undefined) {
    limit = parseWholeNumber(query.limit, MAX_LIMIT);
    if (limit === null) return next(new AppError(400, `limit must be a whole number from 1 to ${MAX_LIMIT}`));
  }

  let action = null;
  if (query.action !== undefined) {
    if (typeof query.action !== 'string' || !AUDIT_ACTIONS.includes(query.action)) {
      return next(new AppError(400, 'Unknown audit action'));
    }
    action = query.action;
  }

  req.auditQuery = { page, limit, action };
  next();
}

module.exports = { validateUserId, validateAuditQuery };