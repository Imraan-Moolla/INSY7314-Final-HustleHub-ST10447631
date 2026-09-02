const authService = require('../services/authService');

/**
 * Auth controller
 * -----------------------------------------------------------------------
 * Deliberately thin. Every function here does the same three things,
 * in order: pull data off the request, call the service that actually
 * does the work, translate the result into an HTTP response. No
 * business rules (duplicate checks, password comparison, token
 * issuance) live here anymore — that all moved to services/authService.js.
 * If a service call throws, next(err) hands it to errorHandler.js,
 * which uses err.status when the service set one (AppError), or falls
 * back to a generic 500 for anything unexpected.
 */

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
    try {
        const { token, user } = await authService.registerUser(req.body);

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            token,
            user,
        });
    } catch (err) {
        next(err);
    }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
    try {
        const { token, user } = await authService.loginUser(req.body);

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user,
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
        const { user } = await authService.getUserProfile(req.user.id);

        return res.status(200).json({
            success: true,
            user,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { register, login, me };