const { hashPassword, comparePassword } = require('../utils/hashpassword');
const generateToken = require('../utils/generateToken');
const User = require('../models/User');

/**
 * Auth controller
 * -----------------------------------------------------------------------
 * Holds the actual business logic behind each auth route. By the time
 * any of these functions run, the request has already passed through
 * its route's middleware chain (see authRoutes.js) — body validation
 * for register/login, or token verification for me — so these
 * functions can trust the shape of req.body / req.user.
 */

/**
 * POST /api/auth/register
 * Creates a new account: checks for a duplicate email, hashes the
 * password, stores the user, and immediately logs them in by issuing
 * a token — so the client doesn't have to call /login separately
 * right after registering.
 */
async function register(req, res, next) {
    try {
        // validateRegisterInput has already confirmed these are present,
        // are strings, and that password === confirmPassword — this
        // destructure just pulls the already-sanitized values out.
        const { fullName, email, password } = req.body;

        // Enforce one account per email. Doing this check before hashing
        // avoids the (small but real) cost of a bcrypt hash for a request
        // that's going to be rejected anyway.
        const existingUser = User.findByEmail(email);
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email address already exists',
            });
        }

        // Never store the plain-text password — only the bcrypt hash.
        const hashedPassword = await hashPassword(password);

        // role is hardcoded to 'client' for now — every self-registered
        // account starts as a regular user. Assigning other roles (e.g.
        // admin) will need its own separate flow later, not this endpoint.
        const user = User.createUser({ fullName, email, hashedPassword, role: 'client' });

        // Sign them straight in: issue a JWT for the account we just
        // created so the client can start making authenticated requests
        // immediately, without a second round trip to /login.
        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            token,
            // toSafeUser strips the password hash before it ever leaves
            // the server — the client should never see this field.
            user: User.toSafeUser(user),
        });
    } catch (err) {
        // Anything unexpected (e.g. JWT_SECRET missing, a bug) is handed
        // to Express's error-handling middleware (errorHandler.js) rather
        // than crashing the process or leaking a stack trace to the client.
        next(err);
    }
}

/**
 * POST /api/auth/login
 * Verifies an email/password pair and, if correct, issues a fresh JWT.
 */
async function login(req, res, next) {
    try {
        const { email, password } = req.body;
        const user = User.findByEmail(email);

        // Small local helper so both failure branches below return the
        // exact same response. This is deliberate: whether the email
        // doesn't exist or the password is wrong, the client gets an
        // identical 401 either way, so a caller can't use the response
        // to figure out which registered emails exist on the system.
        const invalidCredentials = () =>
            res.status(401).json({ success: false, message: 'Invalid email or password' });

        if (!user) return invalidCredentials();

        // comparePassword hashes the submitted password the same way and
        // checks it against the stored hash — bcrypt handles this safely
        // without ever needing to reverse the original hash.
        const passwordMatches = await comparePassword(password, user.password);
        if (!passwordMatches) return invalidCredentials();

        // Credentials check out — issue a new token for this session.
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: User.toSafeUser(user),
        });
    } catch (err) {
        next(err);
    }
}

/**
 * GET /api/auth/me
 * Protected — requireAuth middleware has already verified the JWT and
 * set req.user before this function ever runs.
 */
async function me(req, res, next) {
    try {
        // req.user was set by requireAuth from the token's payload
        // ({ id, role }) — we look the user up fresh here rather than
        // trusting the token's contents alone, so this reflects the
        // user's current stored data (and returns 404 if, say, the
        // account was deleted after the token was issued).
        const user = User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        return res.status(200).json({
            success: true,
            user: User.toSafeUser(user),
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { register, login, me };