const rateLimit = require('express-rate-limit');

function envInt(name, fallback) {
    const value = Number.parseInt(process.env[name], 10);
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

const MINUTE = 60 * 1000;

function createLimiter({ windowMs, limit, message, ...extra }) {
    const minutes = Math.ceil(windowMs / MINUTE);
    const unit = minutes === 1 ? 'minute' : 'minutes';

    return rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        handler: (req, res) => {
            res.status(429).json({
                success: false,
                message: `${message} Please try again in ${minutes} ${unit}.`,
            });
        },
        ...extra,
    });
}

const generalLimiter = createLimiter({
    windowMs: envInt('RATE_LIMIT_WINDOW_MS', 15 * MINUTE),
    limit: envInt('RATE_LIMIT_MAX', 100),
    message: 'Too many requests.',
});

const loginLimiter = createLimiter({
    windowMs: envInt('LOGIN_RATE_LIMIT_WINDOW_MS', 15 * MINUTE),
    limit: envInt('LOGIN_RATE_LIMIT_MAX', 5),
    message: 'Too many login attempts.',
    skipSuccessfulRequests: true,
});

const registerLimiter = createLimiter({
    windowMs: envInt('REGISTER_RATE_LIMIT_WINDOW_MS', 60 * MINUTE),
    limit: envInt('REGISTER_RATE_LIMIT_MAX', 10),
    message: 'Too many accounts created from this connection.',
});

const bookingLimiter = createLimiter({
    windowMs: envInt('BOOKING_RATE_LIMIT_WINDOW_MS', 15 * MINUTE),
    limit: envInt('BOOKING_RATE_LIMIT_MAX', 20),
    message: 'Too many booking requests.',
});

module.exports = { generalLimiter, loginLimiter, registerLimiter, bookingLimiter };
