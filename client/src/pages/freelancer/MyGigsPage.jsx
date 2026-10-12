import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'
import GigForm from '../../components/GigForm'
import { errorMessage } from '../../utils/errors'
import { formatPrice, getId } from '../../utils/format'

export default function MyGigsPage() {
  const [result, setResult] = useState({ status: 'loading', gigs: [], error: '' })
  const [mode, setMode] = useState(null) // null | { type: 'create' } | { type: 'edit', gig }
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null) // the gig waiting for confirmation

  // Load only the logged-in freelancer's gigs (the server filters by the token)
  useEffect(() => {
    let ignore = false

    api
      .myGigs()
      .then((data) => {
        if (!ignore) setResult({ status: 'ready', gigs: data.gigs ?? [], error: '' })
      })
      .catch((err) => {
        if (!ignore) setResult({ status: 'error', gigs: [], error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [])

  function clearMessages() {
    setNotice('')
    setActionError('')
  }

  function openCreate() {
    clearMessages()
    setMode({ type: 'create' })
  }

  function openEdit(gig) {
    clearMessages()
    setMode({ type: 'edit', gig })
  }

  function replaceGig(updated) {
    const id = getId(updated)
    setResult((prev) => ({ ...prev, gigs: prev.gigs.map((g) => (getId(g) === id ? updated : g)) }))
  }

  // Passed to GigForm as onSubmit. If these throw, GigForm shows the error.
  async function handleCreate(values) {
    const data = await api.createGig(values)
    setResult((prev) => ({ ...prev, gigs: [data.gig, ...prev.gigs] }))
    setMode(null)
    setNotice('Gig created.')
  }

  async function handleUpdate(values) {
    const data = await api.updateGig(getId(mode.gig), values)
    replaceGig(data.gig)
    setMode(null)
    setNotice('Gig updated.')
  }

  // Pausing hides the gig from Browse and stops new bookings, but keeps
  // existing bookings and transactions intact.
  async function handleTogglePause(gig) {
    const id = getId(gig)
    const pausing = gig.isActive !== false
    clearMessages()
    setBusyId(id)
    try {
      const data = await api.updateGig(id, { isActive: !pausing })
      replaceGig(data.gig)
      setNotice(pausing ? 'Gig paused. It no longer appears in Browse.' : 'Gig is live again.')
    } catch (err) {
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  // Delete asks for confirmation in the app's own dialog first
  function requestDelete(gig) {
    clearMessages()
    setPendingDelete(gig)
  }

  const closeDialog = useCallback(() => {
    setPendingDelete(null)
  }, [])

  async function confirmDelete() {
    const gig = pendingDelete
    const id = getId(gig)
    setBusyId(id)
    try {
      await api.deleteGig(id)
      setResult((prev) => ({ ...prev, gigs: prev.gigs.filter((g) => getId(g) !== id) }))
      setNotice('Gig deleted.')
    } catch (err) {
      // e.g. 409 "This gig has bookings, so it can't be deleted. Pause it instead…"
      setActionError(errorMessage(err))
    } finally {
      setBusyId(null)
      setPendingDelete(null)
    }
  }

  const { status, gigs, error } = result

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>My gigs</h1>
          <p className="muted">Create and manage the services you offer.</p>
        </div>
        {!mode && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + New gig
          </button>
        )}
      </div>

      <Alert type="success">{notice}</Alert>
      <Alert>{actionError}</Alert>

      {mode?.type === 'create' && (
        <div className="card form-card">
          <h2>New gig</h2>
          <GigForm submitLabel="Create gig" onSubmit={handleCreate} onCancel={() => setMode(null)} />
        </div>
      )}

      {mode?.type === 'edit' && (
        <div className="card form-card">
          <h2>Edit gig</h2>
          <GigForm
            key={getId(mode.gig)}
            initialGig={mode.gig}
            submitLabel="Save changes"
            onSubmit={handleUpdate}
            onCancel={() => setMode(null)}
          />
        </div>
      )}

      <Alert>{error}</Alert>

      {status === 'loading' && <p className="muted">Loading your gigs…</p>}

      {status === 'ready' && gigs.length === 0 && !mode && (
        <div className="card empty">
          <p className="muted">You haven't created any gigs yet.</p>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            Create your first gig
          </button>
        </div>
      )}

      {status === 'ready' && gigs.length > 0 && (
        <div className="stack">
          {gigs.map((gig) => {
            const id = getId(gig)
            const paused = gig.isActive === false
            const busy = busyId === id
            return (
              <div key={id} className="card gig-row">
                <div className="gig-row-info">
                  <Link to={`/gigs/${id}`}>{gig.title}</Link>
                  <div className="row-inline">
                    <span className="badge">{gig.category}</span>
                    {paused && <span className="badge badge-muted">Paused</span>}
                    <span className="price">{formatPrice(gig.price)}</span>
                  </div>
                </div>

                <div className="gig-row-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => openEdit(gig)} disabled={busy}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleTogglePause(gig)}
                    disabled={busy}
                  >
                    {paused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => requestDelete(gig)}
                    disabled={busy}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        danger
        title="Delete this gig?"
        message={
          pendingDelete
            ? `"${pendingDelete.title}" will be removed permanently. Gigs that already have bookings can't be deleted; pause them instead.`
            : ''
        }
        confirmLabel="Delete gig"
        busy={Boolean(pendingDelete) && busyId === getId(pendingDelete)}
        onConfirm={confirmDelete}
        onCancel={closeDialog}
      />
    </section>
  )
}