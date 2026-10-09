// admin service: business logic. No req/res in here.

const User = require('../models/User');

// Returns every user for the admin panel. passwordHash is select:false on the
// schema, so it is never loaded here, and toJSON() strips it again on the way
// out (two layers, so one mistake can't leak a hash).
// We return Mongoose documents (not .lean()) on purpose: lean skips toJSON,
// which would bring back _id and __v and break the response shape.
async function listUsers() {
  // newest first; limit(100) stops one request dumping an unbounded collection
  return User.find().sort({ createdAt: -1 }).limit(100);
}

module.exports = { listUsers };

