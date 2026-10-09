import { Link } from 'react-router-dom'
import { api } from '../../api'
import Alert from '../../components/Alert'
import BookingList from '../../components/BookingList'
import { useApiData } from '../../hooks/useApiData'
import { formatPrice } from '../../utils/format'

// Defined outside the component so useApiData gets the same function every render.
// Promise.all runs both requests at once and waits for both.
const loadMyBookings = () =>
  Promise.all([api.myBookings(), api.myTransactions()]).then(([b, t]) => ({
    bookings: b.bookings ?? [],
    transactions: t.transactions ?? [],
  }))

export default function MyBookingsPage() {
  const { status, data, error } = useApiData(loadMyBookings)

  const totalSpent = data ? data.transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0) : 0

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>My bookings</h1>
          <p className="muted">Gigs you've booked and what you've paid.</p>
        </div>
        {status === 'ready' && data.bookings.length > 0 && (
          <p className="muted small">
            Total spent: <strong>{formatPrice(totalSpent)}</strong>
          </p>
        )}
      </div>

      <Alert>{error}</Alert>

      {status === 'loading' && <p className="muted">Loading your bookings…</p>}

      {status === 'ready' && data.bookings.length === 0 && (
        <div className="card empty">
          <p className="muted">You haven't booked any gigs yet.</p>
          <Link to="/gigs" className="btn btn-primary">
            Browse gigs
          </Link>
        </div>
      )}

      {status === 'ready' && data.bookings.length > 0 && (
        <BookingList bookings={data.bookings} transactions={data.transactions} showClient={false} />
      )}
    </section>
  )
}