const express = require('express');
const {
  listGigs,
  getMyGigs,
  getGig,
  createGig,
  updateGig,
  deleteGig,
} = require('../controllers/gigController');
const {
  validateCreateGig,
  validateUpdateGig,
  validateGigId,
  validateGigQuery,
} = require('../middleware/validateGigInput');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');

/**
 * Gig routes - mounted at /api/gigs in server.js.
 *   GET    /api/gigs          any logged-in user, active gigs only, paginated
 *   GET    /api/gigs/mine     freelancer, their own gigs
 *   GET    /api/gigs/:id      any logged-in user
 *   POST   /api/gigs          freelancer
 *   PUT    /api/gigs/:id      freelancer, owner only
 *   DELETE /api/gigs/:id      freelancer, owner only
 */

const router = express.Router();

router.get('/', requireAuth, validateGigQuery, listGigs);

// Must stay above /:id, otherwise Express treats "mine" as an ID.
router.get('/mine', requireAuth, requireRole('freelancer'), getMyGigs);

router.get('/:id', requireAuth, validateGigId, getGig);

router.post('/', requireAuth, requireRole('freelancer'), validateCreateGig, createGig);

router.put(
  '/:id',
  requireAuth,
  requireRole('freelancer'),
  validateGigId,
  validateUpdateGig,
  updateGig
);

router.delete('/:id', requireAuth, requireRole('freelancer'), validateGigId, deleteGig);

module.exports = router;

