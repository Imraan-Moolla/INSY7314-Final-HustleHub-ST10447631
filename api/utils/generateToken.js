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

    // token expires after 1 hour by default
    return jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    });
}

// checks that a token is valid and not expired, used in requireAuth.js
function verifyToken(token) {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET environment variable is not defined.');
    }

    return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = generateToken;
module.exports.verifyToken = verifyToken;