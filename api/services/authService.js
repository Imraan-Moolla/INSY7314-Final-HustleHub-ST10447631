const { hashPassword, comparePassword } = require('../utils/hashpassword');
const generateToken = require('../utils/generateToken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

/**
 * Auth service
 * -----------------------------------------------------------------------
 * All the business logic for authentication lives here, not in the
 * controller. Each function takes plain data in, returns plain data
 * out (or throws an AppError with a safe message + status), and knows
 * nothing about req/res/HTTP — that's the controller's job.
 *
 */

/**
 * Registers a new user: checks for a duplicate email, hashes the
 * password, stores the account, and issues a token so the caller is
 * logged in immediately.
 */
async function registerUser({ fullName, email, password, role = 'client' }) {
    if (!['client', 'freelancer'].includes(role)) {
        throw new AppError(400, 'Role must be either client or freelancer');
    }
    const passwordHash = await hashPassword(password);

    let user;
    try {
        user = await User.create({ fullName, email, passwordHash, role });
    } catch (err) {
        // 11000 = duplicate key. Relying on the unique index instead of a
        // find-then-create check avoids a race between two simultaneous signups.
        if (err.code === 11000) {
            throw new AppError(409, 'An account with this email address already exists');
        }
        throw err;
    }

    const token = generateToken(user);

    return { token, user: user.toJSON() };
}

const DUMMY_HASH = hashPassword('dummy-password-for-timing-only');

/**
 * Verifies an email/password pair and issues a fresh token on success.
 * Deliberately throws the exact same error for "no such user" and
 * "wrong password" so the response can't be used to enumerate which
 * emails are registered.
 */
async function loginUser({ email, password }) {
    // passwordHash is select:false on the schema, so we must ask for it here
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
        await comparePassword(password, await DUMMY_HASH);
        throw new AppError(401, 'Invalid email or password');
    }

    const passwordMatches = await comparePassword(password, user.passwordHash)
    if (!passwordMatches) {
        throw new AppError(401, 'Invalid email or password');
    }

    const token = generateToken(user);

    return { token, user: user.toJSON() };
}

/**
 * Fetches the profile for an already-authenticated user. `userId`
 * comes from the verified JWT payload (req.user.id), set by the
 * requireAuth middleware before this ever runs.
 */
async function getUserProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
        throw new AppError(404, 'User not found');
    }

    return { user: user.toJSON() };
}

module.exports = { registerUser, loginUser, getUserProfile };

