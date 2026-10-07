import { getToken } from '../auth/tokenStore'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'https://localhost:5000/api'

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let unauthorizedHandler = () => {}

export function onUnauthorized(handler) {
  unauthorizedHandler = handler
}

export function notifyUnauthorized() {
  unauthorizedHandler()
}

const MESSAGES = {
  0: 'Could not reach the server. Check your connection and try again.',
  401: 'Your session has expired. Please log in again.',
  403: "You don't have permission to do that.",
  404: 'We could not find what you were looking for.',
  409: 'That already exists.',
  429: 'Too many attempts. Please wait a few minutes and try again.',
  500: 'Something went wrong on our side. Please try again later.',
}

// Never show raw server errors. Only 400/409 messages are shown, because the
// API contract makes those user-facing validation messages.
export function friendlyMessage(status, serverMessage, isAuthRequest) {
  if (status === 401 && !isAuthRequest) return 'Invalid email or password.'
  if (
    (status === 400 || status === 409) &&
    typeof serverMessage === 'string' &&
    serverMessage.length > 0 &&
    serverMessage.length < 200
  ) {
    return serverMessage
  }
  if (status >= 500) return MESSAGES[500]
  return MESSAGES[status] ?? 'Something went wrong. Please try again.'
}

export async function apiRequest(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError(MESSAGES[0], 0)
  }

  // If the response isn't valid JSON, treat the body as empty
  const data = await res.json().catch(() => null)

  if (!res.ok || data?.success === false) {
    const status = res.ok ? 400 : res.status
    if (status === 401 && auth) notifyUnauthorized()
    throw new ApiError(friendlyMessage(status, data?.message, auth), status)
  }

  return data
}