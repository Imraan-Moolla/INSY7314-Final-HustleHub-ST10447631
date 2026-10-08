import { ApiError } from '../api'

// Only ApiError messages are safe to show (client.js already made them friendly).
// Anything else is an unexpected bug, so show a generic message instead.
export function errorMessage(err) {
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'
}