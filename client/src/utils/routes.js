import { ROLES } from '../constants'

export function homePathFor(role) {
  if (role === ROLES.FREELANCER) return '/my-gigs'
  return '/gigs'
}

// Only allow redirects to paths inside this app (blocks "//evil.com" tricks)
export function safeRedirect(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : null
}