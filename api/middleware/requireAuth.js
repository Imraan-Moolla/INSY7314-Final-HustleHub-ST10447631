const { verifyToken } = require('../utils/generateToken');
const logger = require('../utils/logger');
const logPath = require('../utils/logPath');

function logDenied(req, reason) {
    logger.warn('Access denied', {
        event: 'security.access_denied',
        reason,
        path: logPath(req),
        ip: req.ip,
    });
}

/**
 * requireAuth — requires a valid JWT ("Authorization: Bearer <token>").
 * On success, attaches the decoded payload to req.user and calls next().
 * On failure, returns a generic 401 (both messages are near-identical so
 * a caller can't tell "no token" from "bad token").
 */
function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization || '';

    // Require the "Bearer <token>" scheme; reject anything else.
    if (!authHeader.startsWith('Bearer ')) {
        logDenied(req, 'missing_token');
        return res.status(401).json({
            success: false,
            message: 'Authentication required',
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        // Verifies signature + expiry; throws on failure.
        req.user = verifyToken(token);
        next();
    } catch (err) {
        // Covers tampered and expired tokens; don't leak which.
        logDenied(req, 'invalid_token');
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token',
        });
    }
}

module.exports = requireAuth;