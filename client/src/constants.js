export const ROLES = {
  CLIENT: 'client',
  FREELANCER: 'freelancer',
  ADMIN: 'admin',
}

// Must match GIG_CATEGORIES in api/models/Gig.js (the backend uses lowercase values)
export const GIG_CATEGORIES = [
  'design',
  'writing',
  'development',
  'marketing',
  'video',
  'music',
  'tutoring',
  'other',
]

// Mirrors the API's validation rules (validateAuthInput.js and validateGigInput.js)
export const LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  DESCRIPTION_MAX: 2000,
  NOTES_MAX: 500,
  PRICE_MIN: 1,
  PRICE_MAX: 1000000,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72,
}