const bcrypt = require('bcryptjs');

// The number of salt rounds (higher means more secure but slower)
// 10-12 is generally considered a good balance between security and performance

const SALT_ROUNDS = 10;

/**
 * Hashes a password using bcrypt before it is stored in the database.
 * @param {string} plainpassword  - The password to hash
 * @returns {Promise<string>} - The hashed password
 */
async function hashPassword(plainpassword) {
 if (!plainpassword || typeof plainpassword !== 'string') {
    throw new Error('A valid password string is required for hashing.');
}
const salt = await bcrypt.genSalt(SALT_ROUNDS);
return bcrypt.hash(plainpassword, salt);
}cd

/**
 * Compares a plain password with a hashed password to check if they match.
 * @param {string} plainpassword - The plain password to compare
 * @param {string} hashedpassword - The hashed password to compare against
 * @returns {Promise<boolean>} - True if the passwords match, false otherwise
 */
async function comparePassword(plainpassword, hashedpassword) {
    if (!plainpassword || !hashedpassword) {
        return false; // Return false if either password is missing
    }
    return bcrypt.compare(plainpassword, hashedpassword);
}

module.exports = {hashPassword, comparePassword};