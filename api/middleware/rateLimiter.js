const rateLimit = require('express-rate-limit');
const logger = require('../utils/logger');
const logPath = require('../utils/logPath');

function envInt(name, fallback) {
    const value = Number.parseInt(process.env[name], 10);
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

const MINUTE = 60 * 1000;

function createLimiter({ name, windowMs, limit, message, ...extra }) {
    const minutes = Math.ceil(windowMs / MINUTE);
    const unit = minutes === 1 ? 'minute' : 'minutes';

    return rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        handler: (req, res) => {
            logger.warn('Rate limit exceeded', {
                event: 'security.rate_limited',
                limiter: name,
                path: logPath(req),
                ip: req.ip,
            });
            res.status(429).json({
                success: false,
                message: `${message} Please try again in ${minutes} ${unit}.`,
            });
        },
        ...extra,
    });
}

const generalLimiter = createLimiter({
    name: 'general',
    windowMs: envInt('RATE_LIMIT_WINDOW_MS', 15 * MINUTE),
    limit: envInt('RATE_LIMIT_MAX', 100),
    message: 'Too many requests.',
});

const loginLimiter = createLimiter({
    name: 'login',
    windowMs: envInt('LOGIN_RATE_LIMIT_WINDOW_MS', 15 * MINUTE),
    limit: envInt('LOGIN_RATE_LIMIT_MAX', 5),
    message: 'Too many login attempts.',
    skipSuccessfulRequests: true,
});

const registerLimiter = createLimiter({
    name: 'register',
    windowMs: envInt('REGISTER_RATE_LIMIT_WINDOW_MS', 60 * MINUTE),
    limit: envInt('REGISTER_RATE_LIMIT_MAX', 10),
    message: 'Too many accounts created from this connection.',
});

const bookingLimiter = createLimiter({
    name: 'booking',
    windowMs: envInt('BOOKING_RATE_LIMIT_WINDOW_MS', 15 * MINUTE),
    limit: envInt('BOOKING_RATE_LIMIT_MAX', 20),
    message: 'Too many booking requests.',
});

module.exports = { generalLimiter, loginLimiter, registerLimiter, bookingLimiter };
