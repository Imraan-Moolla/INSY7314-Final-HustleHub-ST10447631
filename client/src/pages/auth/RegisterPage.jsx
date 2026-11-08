import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../../api'
import Alert from '../../components/Alert'
import AuthLayout from '../../components/AuthLayout'
import Icon from '../../components/Icon'
import PasswordInput from '../../components/PasswordInput'
import { isValidEmail, passwordError } from '../../utils/validators'
import { LIMITS, ROLES } from '../../constants'

const INITIAL = {
  fullName: '',
  email: '',
  role: ROLES.CLIENT,
  password: '',
  confirmPassword: '',
}

const ROLE_OPTIONS = [
  { value: ROLES.CLIENT, icon: 'search', title: 'Hire freelancers', text: "I'm a client" },
  { value: ROLES.FREELANCER, icon: 'briefcase', title: 'Offer my services', text: "I'm a freelancer" },
]

export default function RegisterPage() {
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

    const email = form.email.trim()

    setSubmitting(true)
    try {
      // Only creates the account. No session is saved here: the user logs in
      // themselves next, so a token is only ever stored after a real login.
      await api.register({
        fullName: form.fullName.trim(),
        email,
        password: form.password,
        confirmPassword: form.confirmPassword,
        role: form.role,
      })
      void navigate('/login', { replace: true, state: { registeredEmail: email } })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Join as a client to hire, or as a freelancer to get booked.">
      <Alert>{error}</Alert>

      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="role-cards">
          <legend>I want to</legend>
          {ROLE_OPTIONS.map((option) => (
            <label key={option.value} className={`role-card${form.role === option.value ? ' selected' : ''}`}>
              <input
                type="radio"
                name="role"
                value={option.value}
                checked={form.role === option.value}
                onChange={handleChange}
              />
              <Icon name={option.icon} size={20} />
              <span className="role-card-text">
                <strong>{option.title}</strong>
                <span>{option.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <label htmlFor="fullName">Full name</label>
        <input id="fullName" name="fullName" autoComplete="name" value={form.fullName} onChange={handleChange} />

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
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
        />
        <p className="hint">
          {LIMITS.PASSWORD_MIN}-{LIMITS.PASSWORD_MAX} characters, with an uppercase letter, a lowercase letter and a
          number.
        </p>

        <label htmlFor="confirmPassword">Confirm password</label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}