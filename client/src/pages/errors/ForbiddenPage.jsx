import { Link } from 'react-router-dom'

export default function ForbiddenPage() {
  return (
    <section className="card">
      <h1>Access denied</h1>
      <p className="muted">Your account doesn't have permission to view that page.</p>
      <Link to="/" className="btn btn-primary">
        Go to my home page
      </Link>
    </section>
  )
}