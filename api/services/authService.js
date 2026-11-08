const { hashPassword, comparePassword } = require('../utils/hashpassword');
const generateToken = require('../utils/generateToken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const auditService = require('./auditService');

/**
 * Auth service
 * -----------------------------------------------------------------------
 * All the business logic for authentication lives here, not in the
 * controller. Each function takes plain data in, returns plain data
 * out (or throws an AppError with a safe message + status), and knows
 * nothing about req/res/HTTP — that's the controller's job.
 *
 */

// ---- account lockout settings (Part 3 security feature 1) ----------------
function positiveInt(value, fallback) {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : fallback;
}

// how many wrong passwords in a row lock the account
const LOCKOUT_MAX_ATTEMPTS = positiveInt(process.env.LOCKOUT_MAX_ATTEMPTS, 5);
// how long the lock lasts (default 15 minutes)
const LOCKOUT_DURATION_MS = positiveInt(process.env.LOCKOUT_DURATION_MS, 15 * 60 * 1000);

/**
 * Every failed login, whatever the reason, throws this same 401 with the
 * same message. logReason and logUserId are read by the controller for the
 * log line only; errorHandler sends just status + message, so the client
 * can never tell "no such user", "wrong password" and "locked" apart.
 */
function loginFailed(reason, userId = null) {
    const err = new AppError(401, 'Invalid email or password');
    err.logReason = reason;
    err.logUserId = userId;
    return err;
}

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

    // const + one await: Sonar can then see user is always set when we get past here.
    // 11000 = duplicate key. Relying on the unique index instead of a
    // find-then-create check avoids a race between two simultaneous signups.
    const user = await User.create({ fullName, email, passwordHash, role }).catch((err) => {
        if (err.code === 11000) {
            throw new AppError(409, 'An account with this email address already exists');
        }
        throw err;
    });

    const token = generateToken(user);

    return { token, user: user.toJSON() };
}

const DUMMY_HASH = hashPassword('dummy-password-for-timing-only');

/**
 * Adds one to the account's failed-attempt counter. When the counter
 * reaches LOCKOUT_MAX_ATTEMPTS the account is locked for
 * LOCKOUT_DURATION_MS and the counter goes back to zero, so after the lock
 * expires the user gets a full set of attempts again.
 *
 * $inc is atomic in MongoDB, so a burst of parallel guesses cannot all read
 * "4" and slip past the limit together.
 */
async function recordFailedAttempt(user, ip) {
    const updated = await User.findOneAndUpdate(
        { _id: user._id },
        { $inc: { failedLoginAttempts: 1 } },
        { returnDocument: 'after' }
    ).select('+failedLoginAttempts');

    if (!updated || updated.failedLoginAttempts < LOCKOUT_MAX_ATTEMPTS) return;

    const lockUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
    await User.updateOne({ _id: user._id }, { $set: { lockUntil, failedLoginAttempts: 0 } });

    logger.warn('Account locked after repeated failed logins', {
        event: 'auth.account_locked',
        userId: user.id,
        attempts: LOCKOUT_MAX_ATTEMPTS,
        lockedUntil: lockUntil.toISOString(),
        ip,
    });

    await auditService.record({
        action: 'auth.account_locked',
        actorId: null,
        actorRole: 'system',
        targetType: 'user',
        targetId: user._id,
        ip,
        details: { attempts: LOCKOUT_MAX_ATTEMPTS, lockedUntil: lockUntil.toISOString() },
    });
}

/**
 * Verifies an email/password pair and issues a fresh token on success.
 * Deliberately throws the exact same error for "no such user", "wrong
 * password" and "account locked" so the response can't be used to
 * enumerate which emails are registered.
 *
 * `ip` is passed in by the controller for logging and the audit trail only.
 */
async function loginUser({ email, password }, { ip = null } = {}) {
    // passwordHash and the lockout fields are select:false, so ask for them here
    const user = await User.findOne({ email }).select('+passwordHash +failedLoginAttempts +lockUntil');

    if (!user) {
        await comparePassword(password, await DUMMY_HASH);
        // A real wrong password costs one extra database write (the counter).
        // Do a matching write that touches nothing, so "unknown email" and
        // "wrong password" take about the same time to answer.
        await User.updateOne({ _id: null }, { $inc: { failedLoginAttempts: 1 } });
        throw loginFailed('invalid_credentials');
    }

    // bcrypt runs even for a locked account, so a locked account answers in
    // the same time as any other attempt and the lock can't be detected by timing
    const passwordMatches = await comparePassword(password, user.passwordHash);

    const isLocked = user.lockUntil && user.lockUntil.getTime() > Date.now();
    if (isLocked) {
        // Even the correct password is refused while the lock lasts. The
        // counter is not increased, so an attacker can't extend the lock forever.
        throw loginFailed('account_locked', user.id);
    }

    if (!passwordMatches) {
        await recordFailedAttempt(user, ip);
        throw loginFailed('invalid_credentials', user.id);
    }

    // successful login: wipe any earlier failures and any expired lock
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
        await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0, lockUntil: null } });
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

module.exports = { registerUser, loginUser, getUserProfile, LOCKOUT_MAX_ATTEMPTS, 
LOCKOUT_DURATION_MS };