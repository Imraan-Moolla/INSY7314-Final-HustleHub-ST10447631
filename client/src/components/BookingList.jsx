import { Link } from 'react-router-dom'
import Icon from './Icon'
import { clientNameOf, formatDate, formatPrice, getId, gigTitleOf, refId } from '../utils/format'

// showClient = true on the freelancer's page (who booked me?),
// false on the client's page (which freelancer did I book?)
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

        // The freelancer's name is only shown if the API sends it
        const freelancerName = booking.freelancerName ?? booking.freelancer?.fullName
        const who = showClient
          ? `Booked by ${clientNameOf(booking)}`
          : freelancerName
            ? `Freelancer: ${freelancerName}`
            : null

        const content = (
          <>
            <div className="booking-thumb" aria-hidden="true">
              {title.charAt(0).toUpperCase()}
            </div>

            <div className="gig-row-info">
              <h3 className="booking-title">{title}</h3>
              <span className="meta meta-with-icon">
                <Icon name="calendar" size={14} /> {formatDate(booking.createdAt)}
              </span>
              {who && (
                <span className="meta meta-with-icon">
                  <Icon name="user" size={14} /> {who}
                </span>
              )}
              {booking.notes && <p className="muted small notes">"{booking.notes}"</p>}
            </div>

            <div className="booking-row-side">
              <span className="badge badge-status">{booking.status ?? 'confirmed'}</span>
              <span className="price">{amount != null ? formatPrice(amount) : '-'}</span>
              {gigId && (
                <span className="view-details">
                  View details <Icon name="arrowLeft" size={14} />
                </span>
              )}
            </div>
          </>
        )

        // The whole card opens the gig. If the booking has no gig ID, show it without a link.
        return gigId ? (
          <Link key={id} to={`/gigs/${gigId}`} className="card booking-row booking-link">
            {content}
          </Link>
        ) : (
          <div key={id} className="card booking-row">
            {content}
          </div>
        )
      })}
    </div>
  )
}