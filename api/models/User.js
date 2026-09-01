/**
 * User model — Part 1 in-memory store.
 * Just place holder for now untill db implemented part 2**
 */

const users = [];
let nextId = 1;

function findByEmail(email) {
    return users.find((u) => u.email === email);
}

function findById(id) {
    return users.find((u) => u.id === id);
}

function createUser({ fullName, email, hashedPassword, role = 'client' }) {
    const user = {
        id: nextId++,
        fullName,
        email,
        password: hashedPassword,
        role,
        createdAt: new Date().toISOString(),
    };
    users.push(user);
    return user;
}

// Strips the password hash before a user object is ever sent in a response.
function toSafeUser(user) {
    const { password, ...safeUser } = user;
    return safeUser;
}

module.exports = { findByEmail, findById, createUser, toSafeUser };