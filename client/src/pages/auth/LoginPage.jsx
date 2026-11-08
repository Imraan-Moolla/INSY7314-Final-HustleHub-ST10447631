import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { ApiError } from '../../api'
import Alert from '../../components/Alert'
import AuthLayout from '../../components/AuthLayout'
import PasswordInput from '../../components/PasswordInput'
import { isValidEmail } from '../../utils/validators'
import { homePathFor, safeRedirect } from '../../utils/routes'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Set by the Register page after an account is created
  const registeredEmail = location.state?.registeredEmail ?? ''

  const [form, setForm] = useState({ email: registeredEmail, password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const email = form.email.trim()
    if (!email || !form.password) return setError('Email and password are required.')
    if (!isValidEmail(email)) return setError('Please provide a valid email address.')

    setSubmitting(true)
    try {
      const user = await login(email, form.password)
      // void: navigate may return a promise we deliberately don't wait for
      void navigate(safeRedirect(location.state?.from) ?? homePathFor(user.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to manage your gigs, bookings and earnings.">
      <Alert type="success">
        {registeredEmail && !error ? 'Account created. Log in with your new details.' : ''}
      </Alert>
      <Alert>{error}</Alert>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={handleChange}
        />

        <label htmlFor="password">Password</label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="auth-switch">
        New to HustleHub+? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  )
}