import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { clearSession } from './auth/tokenStore'

afterEach(() => {
  clearSession()
  vi.clearAllMocks()
})