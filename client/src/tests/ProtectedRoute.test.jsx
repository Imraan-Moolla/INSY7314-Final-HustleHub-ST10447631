import { describe, it, expect } from 'vitest'
import { screen } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { ProtectedRoute, PublicOnlyRoute } from '../components/ProtectedRoute'
import { loginAs, renderAt } from './testUtils'

function renderGuarded(path) {
  return renderAt(
    path,
    <>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<p>Login page</p>} />
      </Route>
      <Route path="/gigs" element={<p>Browse gigs page</p>} />
      <Route path="/forbidden" element={<p>Forbidden page</p>} />
      <Route element={<ProtectedRoute roles={['freelancer']} />}>
        <Route path="/income" element={<p>Income page</p>} />
      </Route>
    </>,
  )
}

describe('Route guards', () => {
  it('sends logged-out users to the login page', () => {
    renderGuarded('/income')
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('sends a user with the wrong role to the forbidden page', () => {
    loginAs('client')
    renderGuarded('/income')
    expect(screen.getByText('Forbidden page')).toBeInTheDocument()
  })

  it('lets a user with the right role in', () => {
    loginAs('freelancer')
    renderGuarded('/income')
    expect(screen.getByText('Income page')).toBeInTheDocument()
  })

  it('keeps logged-in users away from the login page', () => {
    loginAs('client')
    renderGuarded('/login')
    expect(screen.getByText('Browse gigs page')).toBeInTheDocument()
  })
})