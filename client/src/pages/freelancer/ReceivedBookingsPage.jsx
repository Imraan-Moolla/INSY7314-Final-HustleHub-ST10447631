import { Link } from 'react-router-dom'
import { api } from '../../api'
import Alert from '../../components/Alert'
import BookingList from '../../components/BookingList'
import { useApiData } from '../../hooks/useApiData'

const loadReceivedBookings = () =>
  Promise.all([api.receivedBookings(), api.myTransactions()]).then(([b, t]) => ({
    bookings: b.bookings ?? [],
    transactions: t.transactions ?? [],
  }))

export default function ReceivedBookingsPage() {
  const { status, data, error } = useApiData(loadReceivedBookings)

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Bookings received</h1>
          <p className="muted">Clients who have booked your gigs.</p>
        </div>
        {status === 'ready' && data.bookings.length > 0 && (
          <Link to="/income" className="btn btn-ghost">
            View income
          </Link>
        )}
      </div>

      <Alert>{error}</Alert>

      {status === 'loading' && <p className="muted">Loading bookings…</p>}

      {status === 'ready' && data.bookings.length === 0 && (
        <div className="card empty">
          <p className="muted">No bookings yet. When a client books one of your gigs, it shows up here.</p>
        </div>
      )}

      {status === 'ready' && data.bookings.length > 0 && (
        <BookingList bookings={data.bookings} transactions={data.transactions} showClient />
      )}
    </section>
  )
}