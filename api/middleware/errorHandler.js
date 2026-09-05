/**
 * errorHandler — central error handler, registered last in server.js.
 * Any next(err) lands here. If err.status is set (a deliberate AppError),
 * that status/message is returned as-is. Otherwise it's an unexpected
 * failure: respond 500 with a generic message and log the real error
 * server-side only.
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