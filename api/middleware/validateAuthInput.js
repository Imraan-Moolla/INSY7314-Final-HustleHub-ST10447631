/**
 * Auth input validation middleware.
 * validateRegisterInput — checks required fields, types, email format,
 * password strength (8–72 chars, upper/lower/number), and password match.
 * validateLoginInput — checks email/password are present strings.
 * Both normalise email (lowercase, trimmed) before passing control on.
 */

const logger = require('../utils/logger');

// Roles anyone can pick when signing up. 'admin' is deliberately missing:
// admin accounts are created only by the seed script.
const SELF_SERVICE_ROLES = ['client', 'freelancer'];

// Linear-time email check (the old /^\S+@\S+\.\S+$/ backtracks on long inputs).
// The 254 cap is the standard maximum email length.
function isValidEmail(email) {
  if (email.length > 254 || /\s/.test(email)) return false;
  const at = email.indexOf('@');
  const dot = email.lastIndexOf('.');
  return at > 0 && dot >= at + 2 && dot < email.length - 1;
}

const validateRegisterInput = (req, res, next) => {
  const { fullName, email, password, confirmPassword, role } = req.body || {};

  if (!fullName || !email || !password || !confirmPassword) {
    return res.status(400).json({
      success: false,
      message: 'Full name, email, password, and confirm password are required'
    });
  }

  if (
    typeof fullName !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    typeof confirmPassword !== 'string'
  ) {
    return res.status(400).json({
      success: false,
      message: 'Full name, email, and password fields must be text values'
    });
  }


    // role is optional and defaults to client. Anything else, including
  // 'admin', is rejected with 400 rather than silently downgraded.
  if (role !== undefined && !SELF_SERVICE_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      message: 'Role must be either client or freelancer'
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address'
    });
  }

  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({
      success: false,
      message: 'Password must be between 8 and 72 characters'
    });
  }

  if (!/[A-Z]/.test(password)) {
    return res.status(400).json({
      success: false,
      message: 'Password must contain at least one uppercase letter'
    });
  }

  if (!/[a-z]/.test(password)) {
    return res.status(400).json({
      success: false,
      message: 'Password must contain at least one lowercase letter'
    });
  }

  if (!/[0-9]/.test(password)) {
    return res.status(400).json({
      success: false,
      message: 'Password must contain at least one number'
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({
      success: false,
      message: 'Password and confirm password do not match'
    });
  }
  
  req.body = {
    fullName: fullName.trim(),
    email: email.toLowerCase().trim(),
    password,
    role: role || 'client'
  };

  next();
};



const validateLoginInput = (req, res, next) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    logger.warn('Login failed', { event: 'auth.login.failed', reason: 'missing_fields', ip: req.ip });
    return res.status(400).json({
      success: false,
      message: 'Email and password are required'
    });
  }

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Email and password must be text values'
    });
  }

  req.body = {
    email: email.toLowerCase().trim(),
    password
  };

  next();
};

module.exports = {
  validateRegisterInput,
  validateLoginInput
};