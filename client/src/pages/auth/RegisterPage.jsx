import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { ApiError } from '../../api'
import Alert from '../../components/Alert'
import { isValidEmail, passwordError } from '../../utils/validators'
import { homePathFor } from '../../utils/routes'
import { LIMITS, ROLES } from '../../constants'

const INITIAL = {
  fullName: '',
  email: '',
  role: ROLES.CLIENT,
  password: '',
  confirmPassword: '',
}

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState(INITIAL)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  function validate() {
    if (!form.fullName.trim() || !form.email.trim() || !form.password || !form.confirmPassword) {
      return 'Full name, email, password, and confirm password are required.'
    }
    if (!isValidEmail(form.email.trim())) return 'Please provide a valid email address.'
    const pwError = passwordError(form.password)
    if (pwError) return pwError
    if (form.password !== form.confirmPassword) return 'Password and confirm password do not match.'
    if (![ROLES.CLIENT, ROLES.FREELANCER].includes(form.role)) return 'Please choose a valid role.'
    return null
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const problem = validate()
    if (problem) return setError(problem)

    setSubmitting(true)
    try {
      const user = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        role: form.role,
      })
      navigate(homePathFor(user.role), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <section className="card auth-card">
      <h1>Create an account</h1>
      <p className="muted">Join HustleHub+ to hire talent or sell your skills.</p>

      <Alert>{error}</Alert>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="fullName">Full name</label>
        <input id="fullName" name="fullName" autoComplete="name" value={form.fullName} onChange={handleChange} />

        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} />

        <fieldset className="role-choice">
          <legend>I want to</legend>
          <label>
            <input
              type="radio"
              name="role"
              value={ROLES.CLIENT}
              checked={form.role === ROLES.CLIENT}
              onChange={handleChange}
            />
            Hire freelancers (Client)
          </label>
          <label>
            <input
              type="radio"
              name="role"
              value={ROLES.FREELANCER}
              checked={form.role === ROLES.FREELANCER}
              onChange={handleChange}
            />
            Offer my services (Freelancer)
          </label>
        </fieldset>

        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
        />
        <p className="hint">
          {LIMITS.PASSWORD_MIN}-{LIMITS.PASSWORD_MAX} characters, with an uppercase letter, a lowercase letter and a
          number.
        </p>

        <label htmlFor="confirmPassword">Confirm password</label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
        />

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>

      <p className="muted small">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </section>
  )
}