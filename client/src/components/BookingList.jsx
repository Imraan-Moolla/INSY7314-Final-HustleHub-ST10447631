import { Link } from 'react-router-dom'
import Icon from './Icon'
import { formatDate, formatPrice, getId, gigTitleOf, refId } from '../utils/format'

// showClient = true on the freelancer's page (show the client who booked),
// false on the client's page (show the freelancer they booked).
export default function BookingList({ bookings, transactions, showClient }) {
  // Look up each booking's amount from its transaction
  const amountByBooking = new Map(transactions.map((t) => [refId(t.booking), t.amount]))

  return (
    <div className="stack">
      {bookings.map((booking) => {
        const id = getId(booking)
        const gigId = refId(booking.gig)
        const amount = amountByBooking.get(id)
        const title = gigTitleOf(booking)

        // The other person on this booking. Only the two parties ever see each other's email.
        const contact = showClient ? booking.client : booking.freelancer
        const contactName = typeof contact === 'object' ? contact?.fullName : null
        const contactEmail = typeof contact === 'object' ? contact?.email : null
        const contactLabel = showClient ? 'Client' : 'Freelancer'

        return (
          <div key={id} className="card booking-row">
            <div className="booking-thumb" aria-hidden="true">
              {title.charAt(0).toUpperCase()}
            </div>

            <div className="gig-row-info">
              {gigId ? (
                <Link to={`/gigs/${gigId}`} className="booking-title">
                  {title}
                </Link>
              ) : (
                <span className="booking-title">{title}</span>
              )}
              <span className="meta meta-with-icon">
                <Icon name="calendar" size={14} /> {formatDate(booking.createdAt)}
              </span>
              {contactName && (
                <span className="meta meta-with-icon">
                  <Icon name="user" size={14} /> {contactLabel}: {contactName}
                </span>
              )}
              {contactEmail && (
                <a href={`mailto:${contactEmail}`} className="meta meta-with-icon contact-link">
                  <Icon name="mail" size={14} /> {contactEmail}
                </a>
              )}
              {booking.notes && <p className="muted small notes">"{booking.notes}"</p>}
            </div>

            <div className="booking-row-side">
              <span className="badge badge-status">{booking.status ?? 'confirmed'}</span>
              <span className="price">{amount != null ? formatPrice(amount) : '-'}</span>
              {gigId && (
                <Link to={`/gigs/${gigId}`} className="view-details">
                  View details <Icon name="arrowLeft" size={14} />
                </Link>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}