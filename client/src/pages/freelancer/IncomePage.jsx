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

// Percentages arrive in two shapes: marginalRate is a fraction (0.18 = 18%),
// effectiveRate is already a percentage (6.12 = 6.12%).
const formatRate = (fraction) => `${Math.round((Number(fraction) || 0) * 100)}%`
const formatPercent = (percent) => `${(Number(percent) || 0).toFixed(2)}%`

// "2026-03-01T00:00:00.000Z" -> "1 March 2026"
const formatPeriod = (iso) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getUTCDate()} ${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

// The API sends the period end as an exclusive boundary (1 March of the
// following year). Showing the day before is what a person expects to read.
const formatPeriodEnd = (iso) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  date.setUTCDate(date.getUTCDate() - 1)
  return formatPeriod(date.toISOString())
}

// "R245 101 - R383 100" or "R1 878 601 and above" for the open-ended bracket.
const formatBracketRange = (bracket) => {
  const from = formatPrice(bracket.lowerBound === 0 ? 0 : bracket.lowerBound + 1)
  if (bracket.upperBound === null || bracket.upperBound === undefined) {
    return `${from} and above`
  }
  return `${from} to ${formatPrice(bracket.upperBound)}`
}

const isCurrentBracket = (bracket, gross) =>
  gross > bracket.lowerBound && (bracket.upperBound === null || gross <= bracket.upperBound)

// Four calls, all filtered to the logged-in freelancer by the backend:
// - income summary  -> all-time totals, per-gig breakdown and the tax estimate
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
        // The SARS estimate for the current tax year. Calculated entirely on
        // the server so the figures cannot be altered from the browser.
        tax: incomeData.tax ?? null,
        transactions,
      }
    },
  )

/**
 * Collapsible breakdown of how the estimate was reached.
 *
 * Every figure is taken from the API response, so the explanation cannot
 * drift away from the number shown above it. The bracket table is sent by
 * the server too, rather than being duplicated here, which means a Budget
 * change only has to be made in one place.
 */
function TaxExplainer({ tax }) {
  const brackets = tax.brackets ?? []
  const current = brackets.find((b) => isCurrentBracket(b, tax.grossIncome))
  const amountAboveBound = current ? Math.max(0, tax.grossIncome - current.lowerBound) : 0

  return (
    <details className="tax-explainer">
      <summary>How this estimate is calculated</summary>

      <div className="tax-explainer-body">
        <h3>The method</h3>
        <p>
          South African income tax is progressive: your earnings are taxed in bands, not all at one rate. SARS
          publishes a base amount for each band, which is the tax already owed on everything below it. The
          calculation finds your band, adds that base amount to your band&apos;s rate applied to the portion of
          income above it, then subtracts the rebate every taxpayer receives.
        </p>

        <h3>Your calculation</h3>
        <ol className="tax-steps">
          <li>
            <span className="tax-step-label">Earnings in the {tax.taxYear} tax year</span>
            <span className="tax-step-value">{formatPrice(tax.grossIncome)}</span>
          </li>
          {current && (
            <>
              <li>
                <span className="tax-step-label">Tax already owed on the bands below yours</span>
                <span className="tax-step-value">{formatPrice(current.baseAmount)}</span>
              </li>
              <li>
                <span className="tax-step-label">
                  {formatRate(current.rate)} of the {formatPrice(amountAboveBound)} earned above{' '}
                  {formatPrice(current.lowerBound)}
                </span>
                <span className="tax-step-value">
                  {formatPrice(tax.taxBeforeRebates - current.baseAmount)}
                </span>
              </li>
            </>
          )}
          <li>
            <span className="tax-step-label">Tax before rebates</span>
            <span className="tax-step-value">{formatPrice(tax.taxBeforeRebates)}</span>
          </li>
          <li>
            <span className="tax-step-label">Less the primary rebate</span>
            <span className="tax-step-value">-{formatPrice(tax.rebate)}</span>
          </li>
          <li className="tax-step-total">
            <span className="tax-step-label">Estimated tax</span>
            <span className="tax-step-value">{formatPrice(tax.estimatedTax)}</span>
          </li>
        </ol>

        {tax.belowThreshold && (
          <p className="tax-bracket-note">
            The rebate is larger than the tax owed, so nothing is payable. A rebate cannot produce a refund, so
            the result is held at zero.
          </p>
        )}

        {brackets.length > 0 && (
          <>
            <h3>{tax.taxYear} tax bands</h3>
            <table className="tax-brackets">
              <thead>
                <tr>
                  <th scope="col">Taxable income</th>
                  <th scope="col" className="bracket-rate">
                    Rate above the band floor
                  </th>
                </tr>
              </thead>
              <tbody>
                {brackets.map((bracket) => {
                  const isCurrent = isCurrentBracket(bracket, tax.grossIncome)
                  return (
                    <tr key={bracket.lowerBound} className={isCurrent ? 'is-current' : undefined}>
                      <td>
                        {formatBracketRange(bracket)}
                        {isCurrent ? <span className="meta"> — your band</span> : null}
                      </td>
                      <td className="bracket-rate">{formatRate(bracket.rate)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="tax-bracket-note">
              Every taxpayer receives the primary rebate of {formatPrice(tax.rebate)}. That is why no tax is
              payable below {formatPrice(tax.taxThreshold)}: at that income the tax owed and the rebate are the
              same amount.
            </p>
          </>
        )}

        <h3>What this estimate does not include</h3>
        <ul className="tax-excludes">
          <li>Business expenses you could deduct, such as equipment, data or software</li>
          <li>Retirement annuity contributions and medical aid tax credits</li>
          <li>Income earned outside HustleHub+</li>
          <li>Age-based rebates, as the platform does not collect a date of birth</li>
        </ul>
        <p className="tax-bracket-note">
          Each of these would reduce the amount owed, so treat this figure as an upper bound rather than a
          final assessment.
        </p>

        <p className="tax-source">
          Rates and rebates are the SARS tables for the {tax.taxYear} tax year. The calculation runs on the
          server, so the figures shown here cannot be altered from the browser.
        </p>
      </div>
    </details>
  )
}

export default function IncomePage() {
  const { status, data, error } = useApiData(loadIncome)

  const [year, setYear] = useState(null)
  const [gigFilter, setGigFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('all')
  const [search, setSearch] = useState('')

  const now = new Date()
  const transactions = data?.transactions ?? []
  const byGig = data?.byGig ?? []
  const tax = data?.tax ?? null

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

  // Share of this tax year's earnings taken by tax, for the split bar.
  const taxShare = tax && tax.grossIncome > 0 ? (tax.estimatedTax / tax.grossIncome) * 100 : 0
  const netShare = 100 - taxShare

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

          {/*
            Tax estimate. Deliberately separate from the year picker above:
            the SA tax year runs 1 March to the end of February, so it does
            not line up with the calendar years in that dropdown.
          */}
          {tax && (
            <div className="card tax-card">
              <div className="chart-card-head">
                <h2>Tax estimate · {tax.taxYear} tax year</h2>
                <p className="muted small">
                  {formatPeriod(tax.periodStart)} to {formatPeriodEnd(tax.periodEnd)}
                </p>
              </div>

              {tax.grossIncome === 0 ? (
                <p className="muted">
                  No earnings recorded in the {tax.taxYear} tax year yet. Bookings completed from{' '}
                  {formatPeriod(tax.periodStart)} onwards will appear here.
                </p>
              ) : (
                <>
                  <div className="stats tax-stats">
                    <div className="stat">
                      <span className="stat-label">Earned this tax year</span>
                      <span className="stat-value">{formatPrice(tax.grossIncome)}</span>
                    </div>
                    <div className="stat">
                      <span className="stat-label">Estimated tax</span>
                      <span className="stat-value tax-due">{formatPrice(tax.estimatedTax)}</span>
                    </div>
                    <div className="stat">
                      <span className="stat-label">Estimated take-home</span>
                      <span className="stat-value tax-net">{formatPrice(tax.netIncome)}</span>
                    </div>
                    <div className="stat">
                      <span className="stat-label">Effective rate</span>
                      <span className="stat-value">{formatPercent(tax.effectiveRate)}</span>
                    </div>
                  </div>

                  <div
                    className="tax-split"
                    role="img"
                    aria-label={`Take-home ${formatPercent(netShare)}, tax ${formatPercent(taxShare)}`}
                  >
                    <div className="tax-split-net" style={{ width: `${netShare}%` }} />
                    {tax.estimatedTax > 0 && (
                      <div className="tax-split-tax" style={{ width: `${taxShare}%` }} />
                    )}
                  </div>
                  <div className="tax-legend">
                    <span>
                      <i className="swatch swatch-net" aria-hidden="true" /> Take-home {formatPercent(netShare)}
                    </span>
                    <span>
                      <i className="swatch swatch-tax" aria-hidden="true" /> Tax {formatPercent(taxShare)}
                    </span>
                  </div>

                  <dl className="glance tax-breakdown">
                    <div>
                      <dt>Tax before rebate</dt>
                      <dd>{formatPrice(tax.taxBeforeRebates)}</dd>
                    </div>
                    <div>
                      <dt>Primary rebate</dt>
                      <dd>-{formatPrice(tax.rebate)}</dd>
                    </div>
                    <div>
                      <dt>Marginal rate</dt>
                      <dd>{formatRate(tax.marginalRate)}</dd>
                    </div>
                    <div>
                      <dt>Tax threshold</dt>
                      <dd>{formatPrice(tax.taxThreshold)}</dd>
                    </div>
                  </dl>

                  {tax.belowThreshold ? (
                    <p className="muted small">
                      Your earnings are below the {formatPrice(tax.taxThreshold)} tax threshold for this year, so no
                      tax is estimated. The threshold is the point at which the primary rebate no longer covers the
                      full bill.
                    </p>
                  ) : (
                    <p className="muted small">
                      Your marginal rate is the rate on your next rand earned. Your effective rate is what you
                      actually pay across everything, and is lower because the lower brackets and the rebate are
                      applied first.
                    </p>
                  )}

                  <TaxExplainer tax={tax} />
                </>
              )}

              <p className="muted small tax-disclaimer">{tax.disclaimer}</p>
            </div>
          )}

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
