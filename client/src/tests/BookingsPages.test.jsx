import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { Route } from 'react-router-dom'
import MyBookingsPage from '../pages/client/MyBookingsPage'
import ReceivedBookingsPage from '../pages/freelancer/ReceivedBookingsPage'
import { api, ApiError } from '../api'
import { formatPrice } from '../utils/format'
import { renderAt } from './testUtils'

// Both pages call two endpoints on mount and render whatever comes back.
vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    api: {
      ...actual.api,
      myBookings: vi.fn(),
      receivedBookings: vi.fn(),
      myTransactions: vi.fn(),
    },
  }
})

// ZAR formatting uses non-breaking spaces, which Testing Library normalises in
// the DOM but not in the string you pass it. Compare with whitespace stripped.
const money = (value) => {
  const expected = formatPrice(value).replace(/\s/g, '')
  return (content) => content.replace(/\s/g, '') === expected
}

const BOOKINGS = [
  {
    _id: 'booking-1',
    gig: 'gig-1',
    gigTitle: 'Website copywriting',
    client: { _id: 'user-client', fullName: 'Test Client', email: 'client@test.com' },
    freelancer: { _id: 'user-freelancer', fullName: 'Test Freelancer', email: 'freelancer@test.com' },
    notes: 'Five pages, plain English please.',
    status: 'confirmed',
    createdAt: '2026-10-12T09:00:00.000Z',
  },
  {
    _id: 'booking-2',
    gig: 'gig-2',
    gigTitle: 'Logo design',
    client: { _id: 'user-client', fullName: 'Test Client', email: 'client@test.com' },
    freelancer: { _id: 'user-freelancer', fullName: 'Test Freelancer', email: 'freelancer@test.com' },
    notes: '',
    status: 'confirmed',
    createdAt: '2026-10-14T09:00:00.000Z',
  },
]

const TRANSACTIONS = [
  {
    _id: 'tx-1',
    booking: 'booking-1',
    gig: 'gig-1',
    amount: 2500,
    currency: 'ZAR',
    status: 'completed',
    createdAt: '2026-10-12T09:00:00.000Z',
  },
  {
    _id: 'tx-2',
    booking: 'booking-2',
    gig: 'gig-2',
    amount: 1500,
    currency: 'ZAR',
    status: 'completed',
    createdAt: '2026-10-14T09:00:00.000Z',
  },
]

function renderMyBookings() {
  return renderAt(
    '/my-bookings',
    <>
      <Route path="/my-bookings" element={<MyBookingsPage />} />
      <Route path="/gigs" element={<p>Browse gigs page</p>} />
    </>,
  )
}

function renderReceived() {
  return renderAt(
    '/bookings-received',
    <>
      <Route path="/bookings-received" element={<ReceivedBookingsPage />} />
      <Route path="/income" element={<p>Income page</p>} />
    </>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('MyBookingsPage', () => {
  it('lists the gigs the client has booked', async () => {
    api.myBookings.mockResolvedValue({ success: true, bookings: BOOKINGS })
    api.myTransactions.mockResolvedValue({ success: true, transactions: TRANSACTIONS })
    renderMyBookings()

    expect(await screen.findByText('Website copywriting')).toBeInTheDocument()
    expect(screen.getByText('Logo design')).toBeInTheDocument()
  })

  it('totals what the client has spent across their transactions', async () => {
    api.myBookings.mockResolvedValue({ success: true, bookings: BOOKINGS })
    api.myTransactions.mockResolvedValue({ success: true, transactions: TRANSACTIONS })
    renderMyBookings()

    // 2 500 + 1 500 = 4 000
    expect(await screen.findByText(money(4000))).toBeInTheDocument()
  })

  it('invites the client to browse when they have no bookings', async () => {
    api.myBookings.mockResolvedValue({ success: true, bookings: [] })
    api.myTransactions.mockResolvedValue({ success: true, transactions: [] })
    renderMyBookings()

    expect(await screen.findByText("You haven't booked any gigs yet.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /browse gigs/i })).toBeInTheDocument()
  })

  it('hides the spend total when there is nothing to total', async () => {
    api.myBookings.mockResolvedValue({ success: true, bookings: [] })
    api.myTransactions.mockResolvedValue({ success: true, transactions: [] })
    renderMyBookings()

    await screen.findByText("You haven't booked any gigs yet.")
    expect(screen.queryByText(/Total spent/i)).not.toBeInTheDocument()
  })

  it('shows the server message when the bookings cannot be loaded', async () => {
    api.myBookings.mockRejectedValue(new ApiError('Authentication required', 401))
    api.myTransactions.mockResolvedValue({ success: true, transactions: [] })
    renderMyBookings()

    expect(await screen.findByRole('alert')).toHaveTextContent('Authentication required')
  })

  it('does not leak internal error detail for an unexpected failure', async () => {
    api.myBookings.mockRejectedValue(new Error('TypeError at bookingService.js:88'))
    api.myTransactions.mockResolvedValue({ success: true, transactions: [] })
    renderMyBookings()

    const alert = await screen.findByRole('alert')
    expect(alert).not.toHaveTextContent('bookingService.js')
  })
})

describe('ReceivedBookingsPage', () => {
  it('lists the bookings made on the freelancer\'s gigs', async () => {
    api.receivedBookings.mockResolvedValue({ success: true, bookings: BOOKINGS })
    api.myTransactions.mockResolvedValue({ success: true, transactions: TRANSACTIONS })
    renderReceived()

    expect(await screen.findByText('Website copywriting')).toBeInTheDocument()
    expect(screen.getByText('Logo design')).toBeInTheDocument()
  })

  it('links through to the income dashboard when there are bookings', async () => {
    api.receivedBookings.mockResolvedValue({ success: true, bookings: BOOKINGS })
    api.myTransactions.mockResolvedValue({ success: true, transactions: TRANSACTIONS })
    renderReceived()

    expect(await screen.findByRole('link', { name: /view income/i })).toBeInTheDocument()
  })

  it('explains the empty state and offers no income link', async () => {
    api.receivedBookings.mockResolvedValue({ success: true, bookings: [] })
    api.myTransactions.mockResolvedValue({ success: true, transactions: [] })
    renderReceived()

    expect(await screen.findByText(/No bookings yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /view income/i })).not.toBeInTheDocument()
  })
})