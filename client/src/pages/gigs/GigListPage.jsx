import { useEffect, useState } from 'react'
import { api } from '../../api'
import { useAuth } from '../../auth/useAuth'
import Alert from '../../components/Alert'
import GigCard from '../../components/GigCard'
import { errorMessage } from '../../utils/errors'
import { getId } from '../../utils/format'

const PAGE_SIZE = 9

export default function GigListPage() {
  const { user } = useAuth()
  const firstName = user?.fullName?.split(' ')[0] ?? 'there'

  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ status: 'loading', gigs: [], totalPages: 1, error: '' })

  // Runs after the page appears, and again whenever "page" changes
  useEffect(() => {
    let ignore = false // stops an old, slow response overwriting a newer one

    api
      .listGigs(page, PAGE_SIZE)
      .then((data) => {
        if (!ignore) {
          setResult({
            status: 'ready',
            gigs: data.gigs ?? [],
            totalPages: data.pagination?.pages ?? data.totalPages ?? 1,
            error: '',
          })
        }
      })
      .catch((err) => {
        if (!ignore) setResult({ status: 'error', gigs: [], totalPages: 1, error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [page])

  function goToPage(next) {
    setResult((prev) => ({ ...prev, status: 'loading' }))
    setPage(next)
  }

  const { status, gigs, totalPages, error } = result

  return (
    <section>
      <div className="hero-header">
        <p className="greeting">Hi, {firstName}</p>
        <h1>Find your perfect freelancer</h1>
        <p className="muted">Browse services from local talent and book in a few clicks.</p>
      </div>

      <Alert>{error}</Alert>

      {status === 'loading' && <p className="muted">Loading gigs…</p>}

      {status === 'ready' && gigs.length === 0 && (
        <div className="card empty">
          <p className="muted">No gigs available yet. Check back soon.</p>
        </div>
      )}

      {status === 'ready' && gigs.length > 0 && (
        <>
          <h2 className="section-title">Available gigs</h2>
          <div className="grid">
            {gigs.map((gig) => (
              <GigCard key={getId(gig)} gig={gig} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
              >
                Previous
              </button>
              <span className="muted small">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}