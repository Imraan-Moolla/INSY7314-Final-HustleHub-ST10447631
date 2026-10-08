import { Link } from 'react-router-dom'
import { clientNameOf, formatDate, formatPrice, freelancerNameOf, getId, gigTitleOf, refId } from '../utils/format'

// showClient = true on the freelancer's page (who booked me?),
// false on the client's page (which freelancer did I book?)
export default function BookingList({ bookings, transactions, showClient }) {
  // Look up each booking's amount from its transaction
  const amountByBooking = new Map(transactions.map((t) => [refId(t.booking), t.amount]))

  return (
    <div className="stack">
      {bookings.map((booking) => {
        const id = getId(booking)
        const amount = amountByBooking.get(id)
        const who = showClient
          ? `Booked by ${clientNameOf(booking)}`
          : `Freelancer: ${freelancerNameOf(booking)}`

        return (
          <div key={id} className="card booking-row">
            <div className="gig-row-info">
              <Link to={`/gigs/${refId(booking.gig)}`}>{gigTitleOf(booking)}</Link>
              <span className="meta">
                {who} · {formatDate(booking.createdAt)}
              </span>
              {booking.notes && <p className="muted small notes">"{booking.notes}"</p>}
            </div>

            <div className="booking-row-side">
              <span className="badge badge-success">{booking.status ?? 'confirmed'}</span>
              <span className="price">{amount != null ? formatPrice(amount) : '-'}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}