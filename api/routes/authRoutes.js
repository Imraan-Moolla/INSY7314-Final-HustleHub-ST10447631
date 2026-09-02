const express = require('express');
const { register, login, me } = require('../controllers/authController');
const { validateRegisterInput, validateLoginInput } = require('../middleware/validateAuthInput');
const requireAuth = require('../middleware/requireAuth');

/**
 * Auth routes — /api/auth/*
 * -----------------------------------------------------------------------
 * Defines the three authentication endpoints and wires each one to its
 * validation/auth middleware before the actual controller logic runs.
 *
 * Express runs the arguments to each route left-to-right, like a pipeline:
 *   router.METHOD(path, middleware1, middleware2, ..., finalHandler)
 * Each function must call next() to pass control along, or send a
 * response itself to stop the chain early (e.g. a 400/401 rejection).
 *
 * This router is mounted at /api/auth in server.js:
 *   app.use('/api/auth', require('./routes/authRoutes'));
 * so the routes below resolve to:
 *   POST /api/auth/register
 *   POST /api/auth/login
 *   GET  /api/auth/me
 */

const router = express.Router();

// Register a new account.
// validateRegisterInput checks the request body (required fields, types,
// email format, password strength, password === confirmPassword) and
// rejects bad input with a 400 before `register` ever runs. `register`
// itself still checks for a duplicate email and returns 409 if found.
router.post('/register', validateRegisterInput, register);

// Log in with an existing account.
// validateLoginInput only checks that email/password were sent as
// strings — the actual credential check (does this email exist, does
// the password match) happens inside `login` itself, which always
// returns the same generic 401 message on failure so a caller can't
// tell "wrong email" apart from "wrong password".
router.post('/login', validateLoginInput, login);

// Get the currently authenticated user's profile.
// Unlike the two routes above, this one requires proof of identity
// rather than validating a request body: requireAuth checks for a
// valid "Authorization: Bearer <token>" header, verifies the JWT, and
// attaches the decoded payload to req.user before letting `me` run.
// No valid token -> requireAuth short-circuits with a 401 and `me`
// never executes.
router.get('/me', requireAuth, me);

module.exports = router;