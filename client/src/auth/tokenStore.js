// Token lives in memory, with sessionStorage as a fallback so a page refresh
// doesn't log the user out. sessionStorage clears when the tab closes.
const KEY = 'hh_session'
const ROLES = ['client', 'freelancer', 'admin']
let memory = null

// Rebuilds the session from explicitly checked fields, so only a string token
// and the known user fields are ever stored, whatever the server sent.
// Anything with a bad shape or an unknown role is rejected (returns null).
function cleanSession(raw) {
  if (!raw || typeof raw.token !== 'string' || !raw.user) return null
  const { id, fullName, email, role, createdAt } = raw.user
  if (!ROLES.includes(role)) return null
  const user = {
    id: String(id ?? ''),
    fullName: String(fullName ?? ''),
    email: String(email ?? ''),
    role,
  }
  if (createdAt) user.createdAt = String(createdAt)
  return { token: raw.token, user }
}

export function saveSession(session) {
  const clean = cleanSession(session)
  if (!clean) {
    clearSession()
    return
  }
  memory = clean
  try {
    sessionStorage.setItem(KEY, JSON.stringify(clean))
  } catch {
    // storage unavailable (private mode) - memory still works
  }
}

export function loadSession() {
  if (memory) return memory
  try {
    const raw = sessionStorage.getItem(KEY)
    // validate the stored shape too, in case someone edited it by hand
    memory = raw ? cleanSession(JSON.parse(raw)) : null
  } catch {
    memory = null
  }
  return memory
}

export function clearSession() {
  memory = null
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

export function getToken() {
  return loadSession()?.token ?? null
}