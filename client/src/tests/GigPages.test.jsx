import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import GigListPage from '../pages/gigs/GigListPage'
import GigDetailPage from '../pages/gigs/GigDetailPage'
import { api, ApiError } from '../api'
import { loginAs, renderAt } from './testUtils'

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    api: { ...actual.api, listGigs: vi.fn(), getGig: vi.fn(), createBooking: vi.fn() },
  }
})

const LOGO_GIG = {
  id: 'g1',
  title: 'Logo design',
  description: 'A clean, modern logo.',
  category: 'Design',
  price: 750,
  freelancer: 'u-free',
  freelancerName: 'Fiona Freelancer',
  isActive: true,
  createdAt: '2026-10-01T09:00:00.000Z',
}

describe('GigListPage', () => {
  it('shows the gigs returned by the API', async () => {
    api.listGigs.mockResolvedValue({ success: true, gigs: [LOGO_GIG], totalPages: 1 })
    loginAs('client')
    renderAt('/gigs', <Route path="/gigs" element={<GigListPage />} />)

    expect(await screen.findByText('Logo design')).toBeInTheDocument()
    expect(screen.getByText('by Fiona Freelancer')).toBeInTheDocument()
    expect(api.listGigs).toHaveBeenCalledWith(1, 9)
  })

  it('shows a friendly message when the gigs cannot be loaded', async () => {
    api.listGigs.mockRejectedValue(new ApiError('Something went wrong on our side. Please try again later.', 500))
    loginAs('client')
    renderAt('/gigs', <Route path="/gigs" element={<GigListPage />} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side')
  })
})

describe('GigDetailPage', () => {
  it('lets a client book a gig, sending only the gig ID and notes (never the price)', async () => {
    api.getGig.mockResolvedValue({ success: true, gig: LOGO_GIG })
    api.createBooking.mockResolvedValue({
      success: true,
      booking: { id: 'b1' },
      transaction: { id: 't1', amount: 750 },
    })
    loginAs('client')
    const user = userEvent.setup()
    renderAt('/gigs/g1', <Route path="/gigs/:id" element={<GigDetailPage />} />)

    await screen.findByRole('heading', { name: 'Logo design' })
    await user.type(screen.getByLabelText(/notes/i), 'Need it by Friday')
    await user.click(screen.getByRole('button', { name: /book for/i }))

    expect(api.createBooking).toHaveBeenCalledWith({ gigId: 'g1', notes: 'Need it by Friday' })
    expect(api.createBooking.mock.calls[0][0]).not.toHaveProperty('price')
    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument()
  })

  it('does not show the Book button to the gig owner', async () => {
    api.getGig.mockResolvedValue({ success: true, gig: LOGO_GIG })
    loginAs('freelancer')
    renderAt('/gigs/g1', <Route path="/gigs/:id" element={<GigDetailPage />} />)

    expect(await screen.findByRole('link', { name: /manage in my gigs/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /book for/i })).not.toBeInTheDocument()
  })
})