import { useState } from 'react'
import { api } from '../../api'
import Alert from '../../components/Alert'
import MonthlyIncomeChart from '../../components/MonthlyIncomeChart'
import { useApiData } from '../../hooks/useApiData'
import { clientNameOf, formatDate, formatPrice, getId, refId } from '../../utils/format'

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const sum = (list) => list.reduce((total, t) => total + t.amount, 0)

// Three calls, all filtered to the logged-in freelancer by the backend:
// - income summary  -> all-time totals and per-gig breakdown
// - transactions    -> every payment with its date (for the chart and table)
// - received bookings -> client names to show next to each payment
const loadIncome = () =>
  Promise.all([api.incomeSummary(), api.myTransactions(), api.receivedBookings()]).then(
    ([incomeData, txData, bookingData]) => {
      const summary = incomeData.summary ?? {}
      const clientByBooking = new Map((bookingData.bookings ?? []).map((b) => [getId(b), clientNameOf(b)]))

      const transactions = (txData.transactions ?? [])
        .map((t) => ({
          id: getId(t),
          date: new Date(t.createdAt),
          amount: Number(t.amount) || 0,
          gigId: refId(t.gig),
          gigTitle: t.booking?.gigTitle ?? 'Gig',
          client: clientByBooking.get(refId(t.booking)) ?? 'Client',
        }))
        .filter((t) => !Number.isNaN(t.date.getTime()))
        .sort((a, b) => b.date - a.date)

      return {
        total: summary.totalIncome ?? sum(transactions),
        count: summary.transactionCount ?? transactions.length,
        byGig: (summary.perGig ?? []).map((row) => ({
          gigId: row.gig,
          title: row.gigTitle ?? 'Gig',
          total: row.income ?? 0,
          count: row.transactionCount ?? 0,
        })),
        transactions,
      }
    },
  )

export default function IncomePage() {
  const { status, data, error } = useApiData(loadIncome)

  const [year, setYear] = useState(null)
  const [gigFilter, setGigFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('all')
  const [search, setSearch] = useState('')

  const now = new Date()
  const transactions = data?.transactions ?? []
  const byGig = data?.byGig ?? []

  // Years to choose from: this year plus any year with income
  const years = [...new Set([now.getFullYear(), ...transactions.map((t) => t.date.getFullYear())])].sort(
    (a, b) => b - a,
  )
  const selectedYear = year ?? transactions[0]?.date.getFullYear() ?? now.getFullYear()

  // Everything below is worked out from the transactions for the chosen year
  const yearTx = transactions.filter((t) => t.date.getFullYear() === selectedYear)
  const monthlyTotals = Array.from({ length: 12 }, (_, m) => sum(yearTx.filter((t) => t.date.getMonth() === m)))
  const yearTotal = monthlyTotals.reduce((a, b) => a + b, 0)
  const bestMonth = yearTotal > 0 ? monthlyTotals.indexOf(Math.max(...monthlyTotals)) : -1
  const activeMonths = monthlyTotals.filter((v) => v > 0).length

  const thisMonthTotal = sum(
    transactions.filter((t) => t.date.getFullYear() === now.getFullYear() && t.date.getMonth() === now.getMonth()),
  )

  const total = data?.total ?? 0
  const count = data?.count ?? 0
  const average = count > 0 ? total / count : 0
  const maxGigTotal = Math.max(...byGig.map((g) => g.total), 0)

  // Table filters
  const query = search.trim().toLowerCase()
  const filtered = yearTx.filter(
    (t) =>
      (gigFilter === 'all' || t.gigId === gigFilter) &&
      (monthFilter === 'all' || t.date.getMonth() === Number(monthFilter)) &&
      (!query || t.gigTitle.toLowerCase().includes(query) || t.client.toLowerCase().includes(query)),
  )

  function resetFilters() {
    setGigFilter('all')
    setMonthFilter('all')
    setSearch('')
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Income</h1>
          <p className="muted">Track what you've earned from bookings (payments are simulated).</p>
        </div>
        {status === 'ready' && count > 0 && (
          <label className="income-year">
            Year
            <select value={selectedYear} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <Alert>{error}</Alert>

      {status === 'loading' && <p className="muted">Loading income…</p>}

      {status === 'ready' && (
        <>
          <div className="stats">
            <div className="card stat">
              <span className="stat-label">Total earned</span>
              <span className="stat-value">{formatPrice(total)}</span>
            </div>
            <div className="card stat">
              <span className="stat-label">This month</span>
              <span className="stat-value">{formatPrice(thisMonthTotal)}</span>
            </div>
            <div className="card stat">
              <span className="stat-label">Bookings</span>
              <span className="stat-value">{count}</span>
            </div>
            <div className="card stat">
              <span className="stat-label">Average per booking</span>
              <span className="stat-value">{formatPrice(average)}</span>
            </div>
          </div>

          {count === 0 ? (
            <div className="card empty">
              <p className="muted">No income yet. Once clients book your gigs, your earnings show here.</p>
            </div>
          ) : (
            <>
              <div className="card chart-card">
                <div className="chart-card-head">
                  <h2>Monthly income · {selectedYear}</h2>
                  {bestMonth >= 0 && (
                    <p className="muted small">
                      Best month: <strong>{MONTH_NAMES[bestMonth]}</strong> ({formatPrice(monthlyTotals[bestMonth])})
                    </p>
                  )}
                </div>
                <MonthlyIncomeChart
                  year={selectedYear}
                  totals={monthlyTotals}
                  highlightMonth={selectedYear === now.getFullYear() ? now.getMonth() : -1}
                />
              </div>

              <div className="two-col">
                <div className="card">
                  <h2>Top gigs</h2>
                  {byGig.map((gig) => (
                    <div key={gig.gigId} className="top-gig">
                      <div className="top-gig-head">
                        <strong>{gig.title}</strong>
                        <span>{formatPrice(gig.total)}</span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{ width: `${maxGigTotal > 0 ? (gig.total / maxGigTotal) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="meta">
                        {gig.count} booking{gig.count === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="card">
                  <h2>{selectedYear} at a glance</h2>
                  <dl className="glance">
                    <div>
                      <dt>Earned this year</dt>
                      <dd>{formatPrice(yearTotal)}</dd>
                    </div>
                    <div>
                      <dt>Bookings this year</dt>
                      <dd>{yearTx.length}</dd>
                    </div>
                    <div>
                      <dt>Best month</dt>
                      <dd>{bestMonth >= 0 ? MONTH_NAMES[bestMonth] : '-'}</dd>
                    </div>
                    <div>
                      <dt>Average per active month</dt>
                      <dd>{formatPrice(activeMonths > 0 ? yearTotal / activeMonths : 0)}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="card table-card">
                <h2>Transactions · {selectedYear}</h2>

                <div className="filters">
                  <label>
                    Search
                    <input
                      type="search"
                      placeholder="Gig or client name"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                  <label>
                    Gig
                    <select value={gigFilter} onChange={(e) => setGigFilter(e.target.value)}>
                      <option value="all">All gigs</option>
                      {byGig.map((gig) => (
                        <option key={gig.gigId} value={gig.gigId}>
                          {gig.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Month
                    <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
                      <option value="all">All months</option>
                      {MONTH_NAMES.map((name, i) => (
                        <option key={name} value={i}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="btn btn-ghost" onClick={resetFilters}>
                    Reset
                  </button>
                </div>

                {filtered.length === 0 ? (
                  <p className="muted">No transactions match these filters.</p>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Gig</th>
                        <th>Client</th>
                        <th className="amount-cell">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((t) => (
                        <tr key={t.id}>
                          <td>{formatDate(t.date)}</td>
                          <td>{t.gigTitle}</td>
                          <td>{t.client}</td>
                          <td className="amount-cell">{formatPrice(t.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                <div className="table-footer">
                  <span className="muted">
                    Showing {filtered.length} of {yearTx.length} transactions
                  </span>
                  <strong>Total: {formatPrice(sum(filtered))}</strong>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}