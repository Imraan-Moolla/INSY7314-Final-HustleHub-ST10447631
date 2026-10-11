import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { ROLES } from '../constants'
import Icon from './Icon'

const LINKS = {
  [ROLES.CLIENT]: [
    { to: '/gigs', label: 'Browse gigs' },
    { to: '/bookings', label: 'My bookings' },
  ],
  [ROLES.FREELANCER]: [
    { to: '/my-gigs', label: 'My gigs' },
    { to: '/received', label: 'Bookings received' },
    { to: '/income', label: 'Income' },
    { to: '/gigs', label: 'Browse' },
  ],
  [ROLES.ADMIN]: [{ to: '/gigs', label: 'Browse gigs' }],
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Icon name="briefcase" size={18} />
          </span>
          HustleHub<span>+</span>
        </Link>

        {user ? (
          <nav className="nav-links" aria-label="Main">
            {LINKS[user.role]?.map((link) => (
              <NavLink key={link.to} to={link.to}>
                {link.label}
              </NavLink>
            ))}
            <span className="nav-user">
              {user.fullName} <small>({user.role})</small>
            </span>
            <button type="button" className="btn btn-ghost" onClick={handleLogout}>
              Log out
            </button>
          </nav>
        ) : (
          <nav className="nav-links" aria-label="Main">
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Sign up</NavLink>
          </nav>
        )}
      </div>
    </header>
  )
}