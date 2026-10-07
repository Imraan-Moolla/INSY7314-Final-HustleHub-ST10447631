export const ROLES = {
  CLIENT: 'client',
  FREELANCER: 'freelancer',
  ADMIN: 'admin',
}

// Must match the backend's allowed list 
export const GIG_CATEGORIES = [
  'Design',
  'Development',
  'Writing',
  'Marketing',
  'Video',
  'Music',
  'Tutoring',
  'Other',
]

// Mirrors the API's validation rules (validateAuthInput.js and the gig validators)
export const LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  DESCRIPTION_MAX: 2000,
  NOTES_MAX: 500,
  PRICE_MAX: 1000000,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72,
}