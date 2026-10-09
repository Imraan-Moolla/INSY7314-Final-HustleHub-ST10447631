import { api } from '../../api'
import Alert from '../../components/Alert'
import { useApiData } from '../../hooks/useApiData'
import { formatMonth, formatPrice } from '../../utils/format'

const loadIncome = () => api.incomeSummary().then((data) => data.summary)

export default function IncomePage() {
  const { status, data: summary, error } = useApiData(loadIncome)

  const count = summary?.count ?? 0
  const total = summary?.total ?? 0
  const average = count > 0 ? total / count : 0

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Income</h1>
          <p className="muted">What you've earned from bookings (payments are simulated).</p>
        </div>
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
              <div className="card table-card">
                <h2>By gig</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Gig</th>
                      <th>Bookings</th>
                      <th>Earned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary.byGig ?? []).map((row) => (
                      <tr key={row.gigId}>
                        <td>{row.title}</td>
                        <td>{row.count}</td>
                        <td>{formatPrice(row.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card table-card">
                <h2>By month</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Bookings</th>
                      <th>Earned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary.byMonth ?? []).map((row) => (
                      <tr key={row.month}>
                        <td>{formatMonth(row.month)}</td>
                        <td>{row.count}</td>
                        <td>{formatPrice(row.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}