import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { ApiError } from '../../api'
import Alert from '../../components/Alert'
import { isValidEmail } from '../../utils/validators'
import { homePathFor, safeRedirect } from '../../utils/routes'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ email: '', password: '' })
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
      navigate(safeRedirect(location.state?.from) ?? homePathFor(user.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <section className="card auth-card">
      <h1>Log in</h1>
      <p className="muted">Welcome back to HustleHub+.</p>

      <Alert>{error}</Alert>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
        />

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="muted small">
        No account yet? <Link to="/register">Sign up</Link>
      </p>
    </section>
  )
}