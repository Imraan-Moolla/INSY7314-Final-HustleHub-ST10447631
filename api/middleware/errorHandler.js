/**
 * errorHandler
 * -----------------------------------------------------------------------
 * Central error handler — always registered last in server.js, after
 * every route. Any next(err) call anywhere in the app lands here.
 *
 * Two cases:
 *  - err.status is set (an AppError thrown deliberately by a service,
 *    e.g. 409/401/404): that status and message are safe to show the
 *    client as-is, because we wrote that message ourselves.
 *  - err.status is missing (a genuine unexpected failure — a bug, a
 *    misconfigured env var, etc.): always respond 500 with a generic
 *    message. The real error (with stack trace) is logged server-side
 *    only and never reaches the client.
 */
const errorHandler = (err, req, res, next) => {
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);

    const status = err.status || 500;
    const message = status === 500
        ? 'An unexpected error occurred. Please try again later.'
        : err.message;

    res.status(status).json({
        success: false,
        message,
    });
};

module.exports = errorHandler;