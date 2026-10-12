import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import RegisterPage from '../pages/auth/RegisterPage'
import { api } from '../api'
import { renderAt, TEST_USERS } from './testUtils'

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, api: { ...actual.api, register: vi.fn() } }
})

function renderRegister() {
  return renderAt(
    '/register',
    <>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/gigs" element={<p>Browse gigs page</p>} />
      <Route path="/my-gigs" element={<p>My gigs page</p>} />
      <Route path="/login" element={<p>Login page</p>} />
    </>,
  )
}

async function fillForm(user, { password = 'Password123', confirm = password } = {}) {
  await user.type(screen.getByLabelText('Full name'), 'Test User')
  await user.type(screen.getByLabelText('Email'), 'test@example.com')
  await user.type(screen.getByLabelText('Password'), password)
  await user.type(screen.getByLabelText('Confirm password'), confirm)
}

describe('RegisterPage', () => {
  it('shows a message when the passwords do not match', async () => {
    const user = userEvent.setup()
    renderRegister()

    await fillForm(user, { password: 'Password123', confirm: 'Password124' })
    await user.click(screen.getByRole('button', { name: /sign up/i }))

    expect(screen.getByRole('alert')).toHaveTextContent('Password and confirm password do not match.')
    expect(api.register).not.toHaveBeenCalled()
  })

  it('rejects a password without an uppercase letter', async () => {
    const user = userEvent.setup()
    renderRegister()

    await fillForm(user, { password: 'password123' })
    await user.click(screen.getByRole('button', { name: /sign up/i }))

    expect(screen.getByRole('alert')).toHaveTextContent('Password must contain at least one uppercase letter')
    expect(api.register).not.toHaveBeenCalled()
  })

  it('registers a freelancer with the chosen role, then sends them to log in', async () => {
    api.register.mockResolvedValue({ success: true, token: 'abc', user: TEST_USERS.freelancer })
    const user = userEvent.setup()
    renderRegister()

    await user.click(screen.getByRole('radio', { name: /offer my services/i }))
    await fillForm(user)
    await user.click(screen.getByRole('button', { name: /sign up/i }))

    expect(api.register).toHaveBeenCalledWith({
      fullName: 'Test User',
      email: 'test@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'freelancer',
    })
    // Register no longer starts a session: the user is sent to log in themselves
    expect(await screen.findByText('Login page')).toBeInTheDocument()
  })
})