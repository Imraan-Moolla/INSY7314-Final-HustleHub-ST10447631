import { Link, NavLink } from 'react-router-dom'
import Icon from './Icon'
import { GIG_CATEGORIES } from '../constants'
import { categoryLabel } from '../utils/format'

const POINTS = [
  {
    icon: 'search',
    title: 'Find local talent',
    text: 'Browse design, development, writing and tutoring services from freelancers near you.',
  },
  {
    icon: 'briefcase',
    title: 'Sell your skills',
    text: 'Create gigs, get booked by clients and manage everything in one place.',
  },
  {
    icon: 'chart',
    title: 'Track your earnings',
    text: 'Every booking is recorded, so freelancers can follow their income month by month.',
  },
]

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <div className="auth-layout">
        <aside className="auth-brand">
          <Link to="/" className="auth-logo">
            <span className="auth-logo-mark">
              <Icon name="briefcase" size={18} />
            </span>
            HustleHub<span>+</span>
          </Link>

          <div className="auth-brand-body">
            <p className="auth-eyebrow">Freelance marketplace</p>
            <h2 className="auth-brand-title">
              Where local talent meets <em>real work.</em>
            </h2>
            <p className="auth-brand-text">
              HustleHub+ connects clients with freelancers for everyday projects, from logos to lessons.
            </p>

            <ul className="auth-points">
              {POINTS.map((point) => (
                <li key={point.title}>
                  <span className="auth-point-icon">
                    <Icon name={point.icon} size={18} />
                  </span>
                  <div>
                    <strong>{point.title}</strong>
                    <span>{point.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="auth-categories">
            {GIG_CATEGORIES.slice(0, 5).map((category) => (
              <span key={category}>{categoryLabel(category)}</span>
            ))}
          </div>
        </aside>

        <section className="auth-panel">
          <div className="auth-form">
            <nav className="auth-tabs" aria-label="Account">
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Sign up</NavLink>
            </nav>

            <h1>{title}</h1>
            <p className="muted">{subtitle}</p>
            {children}
          </div>
        </section>
      </div>
    </div>
  )
}