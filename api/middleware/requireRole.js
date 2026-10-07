const AppError = require('../utils/AppError');

/**
 * requireRole(...roles) — must run AFTER requireAuth, which sets req.user.
 * Usage: router.post('/', requireAuth, requireRole('freelancer'), createGig);
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    // If someone forgets requireAuth, fail closed with 401 instead of crashing
    if (!req.user) {
      return next(new AppError(401, 'Authentication required'));
    }

    // 403 = we know who you are, but your role isn't allowed here.
    // The message stays generic so it doesn't reveal which roles exist.
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to do this'));
    }

    next();
  };
}

module.exports = requireRole;