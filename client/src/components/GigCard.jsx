import { Link } from 'react-router-dom'
import Icon from './Icon'
import { formatPrice, freelancerNameOf, getId } from '../utils/format'
import { categoryIconName, categoryKey } from '../utils/categories'

export default function GigCard({ gig }) {
  const key = categoryKey(gig.category)

  return (
    <Link to={`/gigs/${getId(gig)}`} className="gig-card">
      <div className={`gig-cover cover-${key}`}>
        <span className="cover-icon">
          <Icon name={categoryIconName(gig.category)} size={40} />
        </span>
        <span className="badge badge-on-cover">{gig.category}</span>
      </div>

      <div className="gig-card-body">
        <h2>{gig.title}</h2>
        <p className="muted small clamp">{gig.description}</p>
        <div className="gig-card-footer">
          <p className="meta">by {freelancerNameOf(gig)}</p>
          <p className="price">{formatPrice(gig.price)}</p>
        </div>
      </div>
    </Link>
  )
}