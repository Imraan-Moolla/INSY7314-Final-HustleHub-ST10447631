const jwt = require('jsonwebtoken');

/**
 * Signs a JWT token with the provided payload and secret key.
 * The secret lives in the environment variable JWT_SECRET_KEY. (.env)
 * @param {object} user - must have an id property
 * @returns {string} - The signed JWT token
 * 
 */

function generateToken(user) {
    if (!process.env.JWT_SECRET) {
        // If the JWT_SECRET environment variable is not defined, throw an error
        throw new Error('JWT_SECRET environment variable is not defined.');
    }

    const payload = {
        id: user.id || user.id,
        role: user.role,
    };

    return jwt.sign(payload, process.env.JWT_SECRET, { 
        expiresIn: process.env.JWT_EXPIRES_IN || '1h',
     });
    }

    module.exports = generateToken;