import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { Route } from 'react-router-dom'
import IncomePage from '../pages/freelancer/IncomePage'
import { api } from '../api'
import { formatPrice } from '../utils/format'
import { renderAt } from './testUtils'

// The page makes three calls on mount. All three are faked so the tests
// exercise the rendering, not the network.
vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    api: {
      ...actual.api,
      incomeSummary: vi.fn(),
      myTransactions: vi.fn(),
      receivedBookings: vi.fn(),
    },
  }
})

// Testing Library normalises whitespace in the DOM but not in the string you
// hand it. South African currency formatting uses non-breaking spaces, so a
// literal comparison fails even when the text looks identical on screen.
// Comparing with all whitespace stripped avoids that trap.
const money = (value, prefix = '') => {
  const expected = (prefix + formatPrice(value)).replace(/\s/g, '')
  return (content) => content.replace(/\s/g, '') === expected
}

// R135 000 in the 2026/2027 tax year:
//   135 000 x 18%            = R24 300  (bracket 1, base R0)
//   less the primary rebate  = R6 480
//   take-home                = R128 520
//   effective rate           = 6 480 / 135 000 = 4.80%
const TAX_ABOVE_THRESHOLD = {
  currency: 'ZAR',
  taxYear: '2026/2027',
  periodStart: '2026-03-01T00:00:00.000Z',
  periodEnd: '2027-03-01T00:00:00.000Z',
  grossIncome: 135000,
  estimatedTax: 6480,
  netIncome: 128520,
  marginalRate: 0.18,
  effectiveRate: 4.8,
  taxBeforeRebates: 24300,
  rebate: 17820,
  taxThreshold: 99000,
  belowThreshold: false,
  transactionCount: 3,
  disclaimer: 'Estimate only. Not tax advice.',
}

const SUMMARY = {
  currency: 'ZAR',
  totalIncome: 135000,
  transactionCount: 3,
  perGig: [{ gig: 'gig-1', gigTitle: 'Website copywriting', income: 135000, transactionCount: 3 }],
}

function mockIncome({ summary = SUMMARY, tax = TAX_ABOVE_THRESHOLD } = {}) {
  api.incomeSummary.mockResolvedValue({ success: true, summary, tax })
  api.myTransactions.mockResolvedValue({ success: true, transactions: [] })
  api.receivedBookings.mockResolvedValue({ success: true, bookings: [] })
}

function renderIncome() {
  return renderAt('/income', <Route path="/income" element={<IncomePage />} />)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('IncomePage - lifetime totals', () => {
  it('shows the all-time income stats once loaded', async () => {
    mockIncome()
    renderIncome()

    expect(await screen.findByText('Total earned')).toBeInTheDocument()
    expect(screen.getByText('Bookings')).toBeInTheDocument()
    expect(screen.getByText('Average per booking')).toBeInTheDocument()
  })
})

describe('IncomePage - tax estimate card', () => {
  it('labels the card with the SA tax year and its date range', async () => {
    mockIncome()
    renderIncome()

    // The tax year is shown separately from the calendar year picker, because
    // the SA tax year runs 1 March to the end of February.
    expect(await screen.findByText(/Tax estimate . 2026\/2027 tax year/)).toBeInTheDocument()
    expect(screen.getByText('1 March 2026 to 28 February 2027')).toBeInTheDocument()
  })

  it('shows gross, estimated tax, take-home and the effective rate', async () => {
    mockIncome()
    renderIncome()

    expect(await screen.findByText('Earned this tax year')).toBeInTheDocument()
    expect(screen.getAllByText('Estimated tax')[0]).toBeInTheDocument()
    expect(screen.getByText('Estimated take-home')).toBeInTheDocument()

    expect(screen.getAllByText(money(6480))[0]).toBeInTheDocument()
    expect(screen.getByText(money(128520))).toBeInTheDocument()
    expect(screen.getByText('4.80%')).toBeInTheDocument()
  })

  it('shows the SARS calculation step by step', async () => {
    mockIncome()
    renderIncome()

    expect(await screen.findByText('Tax before rebate')).toBeInTheDocument()
    expect(screen.getAllByText(money(24300))[0]).toBeInTheDocument()

    expect(screen.getByText('Primary rebate')).toBeInTheDocument()
    expect(screen.getAllByText(money(17820, '-'))[0]).toBeInTheDocument()

    expect(screen.getByText('Marginal rate')).toBeInTheDocument()
    expect(screen.getAllByText('18%')[0]).toBeInTheDocument()

    expect(screen.getByText('Tax threshold')).toBeInTheDocument()
  })

  it('explains marginal against effective rate when tax is payable', async () => {
    mockIncome()
    renderIncome()

    expect(await screen.findByText(/marginal rate is the rate on your next rand/i)).toBeInTheDocument()
  })

  it('shows the estimate disclaimer sent by the API', async () => {
    mockIncome()
    renderIncome()

    expect(await screen.findByText('Estimate only. Not tax advice.')).toBeInTheDocument()
  })

  it('renders the figures the API returned rather than recalculating them', async () => {
    // The browser must not do the maths. Given a deliberately wrong figure,
    // the page should still display exactly what the server sent.
    mockIncome({ tax: { ...TAX_ABOVE_THRESHOLD, estimatedTax: 1234.56 } })
    renderIncome()

    expect((await screen.findAllByText(money(1234.56)))[0]).toBeInTheDocument()
  })
})

describe('IncomePage - below the tax threshold', () => {
  const belowThreshold = {
    ...TAX_ABOVE_THRESHOLD,
    grossIncome: 50000,
    estimatedTax: 0,
    netIncome: 50000,
    effectiveRate: 0,
    taxBeforeRebates: 9000,
    belowThreshold: true,
  }

  it('explains why no tax is estimated', async () => {
    mockIncome({ tax: belowThreshold })
    renderIncome()

    expect(await screen.findByText(/below the .* tax threshold for this year/i)).toBeInTheDocument()
    expect(screen.queryByText(/marginal rate is the rate on your next rand/i)).not.toBeInTheDocument()
  })
})

describe('IncomePage - no earnings in the tax year', () => {
  it('says so instead of showing a row of zeros', async () => {
    mockIncome({
      tax: {
        ...TAX_ABOVE_THRESHOLD,
        grossIncome: 0,
        estimatedTax: 0,
        netIncome: 0,
        effectiveRate: 0,
        taxBeforeRebates: 0,
        belowThreshold: true,
        transactionCount: 0,
      },
    })
    renderIncome()

    expect(await screen.findByText(/No earnings recorded in the 2026\/2027 tax year yet/i)).toBeInTheDocument()
    expect(screen.queryByText('Earned this tax year')).not.toBeInTheDocument()
  })
})

describe('IncomePage - when the API sends no tax block', () => {
  it('renders the rest of the page without the tax card', async () => {
    mockIncome({ tax: null })
    renderIncome()

    expect(await screen.findByText('Total earned')).toBeInTheDocument()
    expect(screen.queryByText(/Tax estimate/)).not.toBeInTheDocument()
  })
})