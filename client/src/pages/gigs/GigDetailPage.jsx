import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth/useAuth'
import Alert from '../../components/Alert'
import { LIMITS, ROLES } from '../../constants'
import { errorMessage } from '../../utils/errors'
import { formatDate, formatPrice, freelancerNameOf, getId } from '../../utils/format'

export default function GigDetailPage() {
  const { id } = useParams() // the :id part of /gigs/:id
  const { user } = useAuth()

  const [result, setResult] = useState({ status: 'loading', gig: null, error: '' })
  const [notes, setNotes] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmation] = useState(null)

  useEffect(() => {
    let ignore = false

    api
      .getGig(id)
      .then((data) => {
        if (!ignore) setResult({ status: 'ready', gig: data.gig, error: '' })
      })
      .catch((err) => {
        if (!ignore) setResult({ status: 'error', gig: null, error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [id])

  async function handleBook(e) {
    e.preventDefault()
    setBookingError('')

    const trimmed = notes.trim()
    if (trimmed.length > LIMITS.NOTES_MAX) {
      return setBookingError(`Notes must be under ${LIMITS.NOTES_MAX} characters.`)
    }

    setSubmitting(true)
    try {
      // Only the gig ID is sent. The server looks up the price itself,
      // so a user can't change what they pay by editing the request.
      const data = await api.createBooking({ gigId: getId(result.gig), notes: trimmed })
      setConfirmation(data)
    } catch (err) {
      setBookingError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const { status, gig, error } = result

  if (status === 'loading') return <p className="muted">Loading gig…</p>

  if (status === 'error') {
    return (
      <section className="detail-card">
        <Link to="/gigs" className="back-link">
          ← Back to gigs
        </Link>
        <Alert>{error}</Alert>
      </section>
    )
  }

  const ownerId = typeof gig.freelancer === 'object' ? getId(gig.freelancer) : gig.freelancer
  const isOwner = user?.id === ownerId
  const isClient = user?.role === ROLES.CLIENT

  return (
    <section className="detail-card">
      <Link to="/gigs" className="back-link">
        ← Back to gigs
      </Link>

      <article className="card">
        <span className="badge">{gig.category}</span>
        <h1>{gig.title}</h1>
        <p className="meta">
          by {freelancerNameOf(gig)} · listed {formatDate(gig.createdAt)}
        </p>

        <p className="description">{gig.description}</p>

        <div className="detail-footer">
          <p className="price">{formatPrice(gig.price)}</p>

          {isOwner && (
            <Link to="/my-gigs" className="btn btn-ghost">
              Manage in My gigs
            </Link>
          )}
          {!isOwner && !isClient && <p className="muted small">Only clients can book gigs.</p>}
        </div>

        {isClient && confirmation && (
          <Alert type="success">
            Booking confirmed. {formatPrice(confirmation.transaction?.amount ?? gig.price)} has been recorded as a
            simulated payment. <Link to="/bookings">View my bookings</Link>
          </Alert>
        )}

        {isClient && !confirmation && (
          <form onSubmit={handleBook} noValidate>
            <label htmlFor="notes">Notes for the freelancer (optional)</label>
            <textarea
              id="notes"
              name="notes"
              maxLength={LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything they should know before starting?"
            />
            <p className="hint">
              {notes.length}/{LIMITS.NOTES_MAX} characters
            </p>

            <Alert>{bookingError}</Alert>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Booking…' : `Book for ${formatPrice(gig.price)}`}
            </button>
          </form>
        )}
      </article>
    </section>
  )
}