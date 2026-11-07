const authService = require('../services/authService');
const logger = require('../utils/logger');

// controller stays thin — just handles req/res, all the actual logic is in authService


// handles POST /api/auth/register — passes the body to authService and returns the new user + token
async function register(req, res, next) {
    try {
        const { token, user } = await authService.registerUser(req.body);

        logger.info('User registered', { event: 'auth.register.success', userId: user.id, role: user.role });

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



// Login controller: handles POST /api/auth/login
// — passes the body to authService and returns the token + user on success.
// req.ip is passed separately so the service can record it in the audit
// trail if this attempt locks the account.

async function login(req, res, next) {
    try {
        const { token, user } = await authService.loginUser(req.body, { ip: req.ip });

        logger.info('Login succeeded', { event: 'auth.login.success', userId: user.id, role: user.role, ip: req.ip });

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user,
        });
    } catch (err) {
        if (err.status === 401) {
            // The client always gets the same generic 401. The real reason
            // (invalid_credentials or account_locked) goes to the log only.
            logger.warn('Login failed', {
                event: 'auth.login.failed',
                reason: err.logReason || 'invalid_credentials',
                userId: err.logUserId || null,
                ip: req.ip,
            });
        }
        next(err);
    }
}

// requireAuth already checked the token and set req.user before this runs
// handles GET /api/auth/me — returns the profile for the authenticated user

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
