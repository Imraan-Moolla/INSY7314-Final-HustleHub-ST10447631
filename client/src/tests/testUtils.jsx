/* eslint-disable react-refresh/only-export-components */
import { render } from '@testing-library/react'
import { MemoryRouter, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthProvider'
import { saveSession } from '../auth/tokenStore'

export const TEST_USERS = {
  client: { id: 'u-client', fullName: 'Casey Client', email: 'client@test.com', role: 'client' },
  freelancer: { id: 'u-free', fullName: 'Fiona Freelancer', email: 'freelancer@test.com', role: 'freelancer' },
}

// Pretend this user is already logged in
export function loginAs(role) {
  saveSession({ token: 'test-token', user: TEST_USERS[role] })
}

// Draw the given routes, starting at the given URL
export function renderAt(path, routes) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>{routes}</Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}