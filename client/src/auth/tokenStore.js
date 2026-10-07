// Token lives in memory, with sessionStorage as a fallback so a page refresh
// doesn't log the user out. sessionStorage clears when the tab closes.
const KEY = 'hh_session'
let memory = null

export function saveSession(session) {
  memory = session
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // storage unavailable (private mode) - memory still works
  }
}

export function loadSession() {
  if (memory) return memory
  try {
    const raw = sessionStorage.getItem(KEY)
    memory = raw ? JSON.parse(raw) : null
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