import { LIMITS } from '../constants'

// Same rules and messages as the API's validateAuthInput.js,
// so users get instant feedback; the server is still the authority.

export function isValidEmail(email) {
  if (typeof email !== 'string' || /\s/.test(email)) return false
  const at = email.indexOf('@')
  const dot = email.lastIndexOf('.')
  // something before "@", at least one char between "@" and the last ".", something after it
  return at > 0 && dot >= at + 2 && dot < email.length - 1
}

export function passwordError(password) {
  if (password.length < LIMITS.PASSWORD_MIN || password.length > LIMITS.PASSWORD_MAX) {
    return `Password must be between ${LIMITS.PASSWORD_MIN} and ${LIMITS.PASSWORD_MAX} characters`
  }
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter'
  if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter'
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number'
  return null
}