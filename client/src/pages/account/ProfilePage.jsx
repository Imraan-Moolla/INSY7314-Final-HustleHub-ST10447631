import { api } from '../../api'
import Alert from '../../components/Alert'
import { useApiData } from '../../hooks/useApiData'
import { formatDate } from '../../utils/format'

// Always loads the account from the server, so it shows verified details
const loadProfile = () => api.me().then((data) => data.user)

export default function ProfilePage() {
  const { status, data: user, error } = useApiData(loadProfile)

  const initials = (user?.fullName ?? '')
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>My profile</h1>
          <p className="muted">Your account details.</p>
        </div>
      </div>

      <Alert>{error}</Alert>

      {status === 'loading' && <p className="muted">Loading profile…</p>}

      {status === 'ready' && user && (
        <div className="card profile-card">
          <div className="profile-head">
            <div className="profile-avatar" aria-hidden="true">
              {initials}
            </div>
            <div>
              <h2>{user.fullName}</h2>
              <span className="badge">{user.role}</span>
            </div>
          </div>

          <dl className="profile-details">
            <div>
              <dt>Full name</dt>
              <dd>{user.fullName}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Account type</dt>
              <dd className="capitalize">{user.role}</dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  )
}
