/**
 * errorHandler — central error handler, registered last in server.js.
 * Any next(err) lands here. If err.status is set (a deliberate AppError),
 * that status/message is returned as-is. Otherwise it's an unexpected
 * failure: respond 500 with a generic message and log the real error
 * server-side only.
 */
const logger = require('../utils/logger');
const logPath = require('../utils/logPath');

const errorHandler = (err, req, res, next) => {
    // Headers already sent means we can't write JSON any more; let Express close the connection.
    if (res.headersSent) return next(err);

    // Default: unknown failure, generic message.
    let status = 500;
    let message = 'An unexpected error occurred. Please try again later.';

    if (err.type === 'entity.parse.failed') {
        // Malformed JSON. The parser's own text echoes part of the input, so replace it.
        status = 400;
        message = 'Request body is not valid JSON.';
    } else if (err.type === 'entity.too.large') {
        // Hit the 10kb cap in server.js.
        status = 413;
        message = 'Request body is too large.';
    } else if (err.type && err.status >= 400 && err.status < 500) {
        // Any other body-parser failure.
        status = err.status;
        message = 'Invalid request.';
    } else if (err.name === 'CastError') {
        // Mongoose couldn't cast a value (e.g. bad ObjectId): client error, not a server bug.
        status = 400;
        message = 'Invalid identifier.';
    } else if (err.name === 'ValidationError') {
        // Mongoose schema validation text names fields and values, so keep it generic.
        status = 400;
        message = 'Invalid input.';
    } else if (err.code === 11000) {
        // Mongo duplicate key (unique email, one transaction per booking).
        status = 409;
        message = 'That record already exists.';
    } else if (err.status && err.status < 500) {
        // Deliberate AppError: its message is written to be client-safe.
        status = err.status;
        message = err.message;
    }

    const echoesInput = Boolean(err.type)
        || err.name === 'CastError' || err.name === 'ValidationError' || err.code === 11000;
    logger.log(status >= 500 ? 'error' : 'warn', 'Request error', {
        event: 'error.unhandled',
        name: err.name,
        message: echoesInput ? (err.type || err.name) : err.message,
        statusCode: status,
        method: req.method,
        path: logPath(req),
        stack: status >= 500 && !echoesInput ? err.stack : undefined,
    });

    res.status(status).json({ success: false, message });
};
    module.exports = errorHandler;