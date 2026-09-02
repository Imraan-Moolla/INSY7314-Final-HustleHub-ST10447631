/**
 * AppError
 * -----------------------------------------------------------------------
 * A regular Error with an HTTP status attached to it. Services throw
 * this for "expected" failures (duplicate email, bad credentials, user
 * not found) so the message is safe to show the client directly.
 *
 * errorHandler.js checks for `err.status`: if it's set, that status and
 * message are sent as-is; if it's missing (a genuine unexpected bug),
 * it still falls back to a generic 500 and hides the real message.
 */
class AppError extends Error {
    constructor(status, message) {
        super(message);
        this.name = 'AppError';
        this.status = status;
    }
}

module.exports = AppError;