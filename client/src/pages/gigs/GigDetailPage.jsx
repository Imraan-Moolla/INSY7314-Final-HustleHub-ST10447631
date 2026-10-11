import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth/useAuth'
import Alert from '../../components/Alert'
import Icon from '../../components/Icon'
import { LIMITS, ROLES } from '../../constants'
import { errorMessage } from '../../utils/errors'
import { categoryLabel, formatDate, formatPrice, freelancerNameOf, getId } from '../../utils/format'
import { categoryIconName, categoryKey } from '../../utils/categories'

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
          <Icon name="arrowLeft" size={16} /> Back to gigs
        </Link>
        <Alert>{error}</Alert>
      </section>
    )
  }

  const ownerId = typeof gig.freelancer === 'object' ? getId(gig.freelancer) : gig.freelancer
  const isOwner = user?.id === ownerId
  const isClient = user?.role === ROLES.CLIENT
  const key = categoryKey(gig.category)

  return (
    <section className="detail-card">
      <Link to="/gigs" className="back-link">
        <Icon name="arrowLeft" size={16} /> Back to gigs
      </Link>

      <article className="card detail">
        <div className={`detail-cover cover-${key}`}>
          <span className="cover-icon">
            <Icon name={categoryIconName(gig.category)} size={56} />
          </span>
        </div>

        <div className="detail-body">
          <span className="badge">{gig.category}</span>
          <h1>{gig.title}</h1>
          <p className="meta">
            by {freelancerNameOf(gig)} · listed {formatDate(gig.createdAt)}
          </p>

          <div className="chips">
            <div className="chip">
              <Icon name="tag" size={20} />
              {categoryLabel(gig.category)}
            </div>
            <div className="chip">
              <Icon name="user" size={20} />
              {freelancerNameOf(gig)}
            </div>
            <div className="chip">
              <Icon name="calendar" size={20} />
              {formatDate(gig.createdAt)}
            </div>
          </div>

          <h2 className="section-title">About this gig</h2>
          <p className="description">{gig.description}</p>

          <div className="detail-footer">
            <div>
              <p className="meta">Price</p>
              <p className="price">{formatPrice(gig.price)}</p>
            </div>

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
            <form onSubmit={handleBook} noValidate className="booking-form">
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

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? 'Booking…' : `Book for ${formatPrice(gig.price)}`}
              </button>
            </form>
          )}
        </div>
      </article>
    </section>
  )
}