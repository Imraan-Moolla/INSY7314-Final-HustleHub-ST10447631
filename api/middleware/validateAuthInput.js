/**
 * Auth input validation middleware.
 * validateRegisterInput — checks required fields, types, email format,
 * password strength (8–72 chars, upper/lower/number), and password match.
 * validateLoginInput — checks email/password are present strings.
 * Both normalise email (lowercase, trimmed) before passing control on.
 */

const validateRegisterInput = (req, res, next) => {
  const { fullName, email, password, confirmPassword } = req.body;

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

  if (!/^\S+@\S+\.\S+$/.test(email)) {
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
    password
  };

  next();
};

const validateLoginInput = (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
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