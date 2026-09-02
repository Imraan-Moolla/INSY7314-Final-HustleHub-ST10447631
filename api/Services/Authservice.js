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
 * This is also what makes the logic unit-testable on its own: you can
 * call registerUser({...}) directly in a test without spinning up
 * Express at all.
 */

/**
 * Registers a new user: checks for a duplicate email, hashes the
 * password, stores the account, and issues a token so the caller is
 * logged in immediately.
 */
async function registerUser({ fullName, email, password }) {
    const existingUser = User.findByEmail(email);
    if (existingUser) {
        throw new AppError(409, 'An account with this email address already exists');
    }

    const hashedPassword = await hashPassword(password);

    // role is hardcoded — there's no way to self-register as anything
    // other than 'client' through this endpoint.
    const user = User.createUser({ fullName, email, hashedPassword, role: 'client' });

    const token = generateToken(user);

    return { token, user: User.toSafeUser(user) };
}

/**
 * Verifies an email/password pair and issues a fresh token on success.
 * Deliberately throws the exact same error for "no such user" and
 * "wrong password" so the response can't be used to enumerate which
 * emails are registered.
 */
async function loginUser({ email, password }) {
    const user = User.findByEmail(email);
    if (!user) {
        throw new AppError(401, 'Invalid email or password');
    }

    const passwordMatches = await comparePassword(password, user.password);
    if (!passwordMatches) {
        throw new AppError(401, 'Invalid email or password');
    }

    const token = generateToken(user);

    return { token, user: User.toSafeUser(user) };
}

/**
 * Fetches the profile for an already-authenticated user. `userId`
 * comes from the verified JWT payload (req.user.id), set by the
 * requireAuth middleware before this ever runs.
 */
async function getUserProfile(userId) {
    const user = User.findById(userId);
    if (!user) {
        throw new AppError(404, 'User not found');
    }

    return { user: User.toSafeUser(user) };
}

module.exports = { registerUser, loginUser, getUserProfile };