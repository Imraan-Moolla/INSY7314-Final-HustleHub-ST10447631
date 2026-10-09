import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import LoginPage from '../pages/auth/LoginPage'
import { api, ApiError } from '../api'
import { renderAt, TEST_USERS } from './testUtils'

// Replace the real api.login with a fake we control
vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, api: { ...actual.api, login: vi.fn() } }
})

function renderLogin() {
  return renderAt(
    '/login',
    <>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/gigs" element={<p>Browse gigs page</p>} />
    </>,
  )
}

describe('LoginPage', () => {
  it('renders the email and password fields', () => {
    renderLogin()

    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument()
  })

  it('shows an error and does not call the API when submitted empty', async () => {
    const user = userEvent.setup()
    renderLogin()

    await user.click(screen.getByRole('button', { name: /log in/i }))

    expect(screen.getByRole('alert')).toHaveTextContent('Email and password are required.')
    expect(api.login).not.toHaveBeenCalled()
  })

  it('sends the trimmed email and password, then goes to the home page', async () => {
    api.login.mockResolvedValue({ success: true, token: 'abc', user: TEST_USERS.client })
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText('Email'), '  client@test.com  ')
    await user.type(screen.getByLabelText('Password'), 'Password123')
    await user.click(screen.getByRole('button', { name: /log in/i }))

    expect(api.login).toHaveBeenCalledWith({ email: 'client@test.com', password: 'Password123' })
    expect(await screen.findByText('Browse gigs page')).toBeInTheDocument()
  })

  it('shows the server message when the login is rejected', async () => {
    api.login.mockRejectedValue(new ApiError('Invalid email or password', 401))
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText('Email'), 'client@test.com')
    await user.type(screen.getByLabelText('Password'), 'WrongPass1')
    await user.click(screen.getByRole('button', { name: /log in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })

  it('hides unexpected error details behind a generic message', async () => {
    api.login.mockRejectedValue(new Error('TypeError at server.js:42'))
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText('Email'), 'client@test.com')
    await user.type(screen.getByLabelText('Password'), 'Password123')
    await user.click(screen.getByRole('button', { name: /log in/i }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Something went wrong. Please try again.')
    expect(alert).not.toHaveTextContent('server.js')
  })
})