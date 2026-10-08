import { Link } from 'react-router-dom'
import { formatPrice, freelancerNameOf, getId } from '../utils/format'

export default function GigCard({ gig }) {
  return (
    <Link to={`/gigs/${getId(gig)}`} className="card gig-card">
      <span className="badge">{gig.category}</span>
      <h2>{gig.title}</h2>
      <p className="muted small clamp">{gig.description}</p>
      <p className="meta">by {freelancerNameOf(gig)}</p>
      <p className="price">{formatPrice(gig.price)}</p>
    </Link>
  )
}