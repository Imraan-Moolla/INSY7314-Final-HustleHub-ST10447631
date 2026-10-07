const jwt = require('jsonwebtoken');

// creates a signed JWT for a user after they register or log in
function generateToken(user) {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not defined.');
    }

    // only store id and role in the token, nothing sensitive
    const payload = {
        id: user.id,
        role: user.role,
    };

    // Algorithm is pinned so the token can't choose how it gets verified.
    // Short expiry limits how long a leaked token is useful.
    return jwt.sign(payload, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    });
}

// checks that a token is valid and not expired, used in requireAuth.js
function verifyToken(token) {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not defined.');
    }

    // Only accept HS256. Without this list, a forged token whose header
    // claims a different algorithm (the classic "alg: none" attack) is a risk.
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
}

module.exports = generateToken;
module.exports.verifyToken = verifyToken;