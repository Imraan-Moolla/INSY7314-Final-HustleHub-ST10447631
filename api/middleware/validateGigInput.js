/**
 * Gig input validation middleware.
 * validateCreateGig  - all of title, description, category, price are required.
 * validateUpdateGig  - any subset of the editable fields, at least one.
 * validateGigId      - rejects malformed :id params before they reach Mongoose.
 * validateGigQuery   - checks page/limit for GET /api/gigs (limit capped at 50).
 * Every body is rebuilt from whitelisted fields only, so freelancer, _id,
 * createdAt and anything else a client sends is dropped here.
 */

const { GIG_CATEGORIES } = require('../models/Gig');

const MAX_PRICE = 1000000;
const MAX_LIMIT = 50;

// Stops absurd page numbers turning into a huge skip() value in the query.
const MAX_PAGE = 10000;

// Returns an error message for the first invalid field, or null if all are fine.
// Only checks fields that are present, so create and update can share it.
function checkGigFields({ title, description, category, price, isActive }) {
  if (title !== undefined) {
    if (typeof title !== 'string') return 'Title must be text';
    const len = title.trim().length;
    if (len < 3 || len > 100) return 'Title must be between 3 and 100 characters';
  }

  if (description !== undefined) {
    if (typeof description !== 'string') return 'Description must be text';
    const len = description.trim().length;
    if (len < 1 || len > 2000) return 'Description must be between 1 and 2000 characters';
  }

  if (category !== undefined) {
    // typeof check first: stops objects like { "$ne": null } reaching the query
    if (typeof category !== 'string' || !GIG_CATEGORIES.includes(category)) {
      return `Category must be one of: ${GIG_CATEGORIES.join(', ')}`;
    }
  }

  if (price !== undefined) {
    if (typeof price !== 'number' || !Number.isFinite(price)) return 'Price must be a number';
    if (price < 1 || price > MAX_PRICE) return `Price must be between 1 and ${MAX_PRICE}`;
    if (Number(price.toFixed(2)) !== price) return 'Price can have at most 2 decimal places';
  }

  if (isActive !== undefined && typeof isActive !== 'boolean') {
    return 'isActive must be true or false';
  }

  return null;
}

// Copies only the allowed fields, trimming text.
function pickGigFields(body) {
  const clean = {};
  if (body.title !== undefined) clean.title = body.title.trim();
  if (body.description !== undefined) clean.description = body.description.trim();
  if (body.category !== undefined) clean.category = body.category;
  if (body.price !== undefined) clean.price = body.price;
  if (body.isActive !== undefined) clean.isActive = body.isActive;
  return clean;
}

const validateCreateGig = (req, res, next) => {
  const { title, description, category, price } = req.body || {};

  if (!title || !description || !category || price === undefined) {
    return res.status(400).json({
      success: false,
      message: 'Title, description, category, and price are required'
    });
  }

  const error = checkGigFields(req.body);
  if (error) return res.status(400).json({ success: false, message: error });

  req.body = pickGigFields(req.body);
  next();
};

const validateUpdateGig = (req, res, next) => {
  const error = checkGigFields(req.body || {});
  if (error) return res.status(400).json({ success: false, message: error });

  const clean = pickGigFields(req.body || {});
  if (Object.keys(clean).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Provide at least one field to update'
    });
  }

  req.body = clean;
  next();
};

// A regex rather than mongoose.isValidObjectId, because that function also
// accepts any 12-character string, which would slip through as a valid ID.
const validateGigId = (req, res, next) => {
  if (typeof req.params.id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid gig ID' });
  }
  next();
};

// Stores the cleaned numbers on req.pagination so the controller never reads
// raw query strings. Query values are strings (or arrays/objects if tampered).
const validateGigQuery = (req, res, next) => {
  const { page = '1', limit = '10' } = req.query;

  if (typeof page !== 'string' || typeof limit !== 'string' ||
      !/^\d+$/.test(page) || !/^\d+$/.test(limit)) {
    return res.status(400).json({
      success: false,
      message: 'Page and limit must be positive whole numbers'
    });
  }

  const pageNum = Number.parseInt(page, 10);
  const limitNum = Number.parseInt(limit, 10);
  
  if (pageNum < 1 || limitNum < 1 || pageNum > MAX_PAGE) {
    return res.status(400).json({
      success: false,
      message: 'Page and limit must be positive whole numbers'
    });
  }

  req.pagination = { page: pageNum, limit: Math.min(limitNum, MAX_LIMIT) };
  next();
};

module.exports = {
  validateCreateGig,
  validateUpdateGig,
  validateGigId,
  validateGigQuery
};