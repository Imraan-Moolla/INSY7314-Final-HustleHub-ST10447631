const jwt = require('jsonwebtoken');

/**
 * generateToken / verifyToken
 * -----------------------------------------------------------------------
 * The sign/verify pair for JWT (JSON Web Token) authentication.
 *
 * generateToken() is called right after a user registers or logs in
 * successfully (see authController.js) to issue them a token. That
 * token is handed back to the client, who stores it and sends it back
 * on every future request as proof of identity — that's what
 * requireAuth.js is checking for on protected routes.
 *
 * verifyToken() is the other half: given a token a client sent back,
 * it confirms the token was actually signed by this server (not forged)
 * and hasn't expired, then returns the data that was embedded in it.
 *
 * Both functions rely on JWT_SECRET, a private key that only this
 * server knows (kept in .env, never committed to git). It's what makes
 * a token trustworthy: anyone can read a JWT's contents, but only
 * someone with JWT_SECRET can produce one with a valid signature.
 */
function generateToken(user) {
    // Fail loudly and immediately if the server is misconfigured, rather
    // than silently signing tokens with `undefined` as the secret.
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not defined.');
    }

    // The payload is what gets embedded inside the token itself.
    // Kept deliberately minimal — just enough to identify the user and
    // their permission level. Never put sensitive data here: a JWT's
    // payload is base64-encoded, not encrypted, so anyone who has the
    // token can decode and read it (they just can't forge or alter it
    // without knowing JWT_SECRET).
    const payload = {
        id: user.id,
        role: user.role,
    };

    // Signs the payload, producing the actual token string. `expiresIn`
    // bakes an expiry into the token itself, so a stolen/leaked token
    // stops working on its own after this window — defaults to 1 hour
    // if JWT_EXPIRES_IN isn't set in the environment.
    return jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    });
}

function verifyToken(token) {
    // Same guard as above — without JWT_SECRET there's nothing to
    // verify the signature against.
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not defined.');
    }

    // jwt.verify does two checks in one call:
    //   1. Was this token signed with JWT_SECRET? (catches forged/tampered tokens)
    //   2. Has it passed its expiresIn deadline? (catches expired tokens)
    // If either check fails, this throws — the caller (requireAuth.js)
    // is expected to catch it and respond with 401.
    // On success, returns the original payload: { id, role }.
    return jwt.verify(token, process.env.JWT_SECRET);
}

// generateToken is the primary export (used as `require('./generateToken')`),
// with verifyToken attached as a property on it so both can be imported
// from the same module — e.g. `const { verifyToken } = require('../utils/generateToken')`.
module.exports = generateToken;
module.exports.verifyToken = verifyToken;