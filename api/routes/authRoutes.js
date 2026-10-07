const express = require('express');
const { register, login, me } = require('../controllers/authController');
const { validateRegisterInput, validateLoginInput } = require('../middleware/validateAuthInput');
const requireAuth = require('../middleware/requireAuth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiter');

/**
 * Auth routes — mounted at /api/auth in server.js.
 *   POST /api/auth/register
 *   POST /api/auth/login
 *   GET  /api/auth/me
 */

const router = express.Router();

// Validate input, then create the account (register returns 409 on duplicate email).
router.post('/register', registerLimiter, validateRegisterInput, register);

// Validate input, then check credentials (login returns a generic 401 on failure).
router.post('/login', loginLimiter, validateLoginInput, login);

// Requires a valid Bearer token; requireAuth verifies the JWT before me runs.
router.get('/me', requireAuth, me);

module.exports = router;