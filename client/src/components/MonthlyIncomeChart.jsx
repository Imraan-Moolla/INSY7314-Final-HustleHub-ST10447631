import { formatPrice } from '../utils/format'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Short axis labels like "R 1,5 k"
const compact = new Intl.NumberFormat('en-ZA', {
  style: 'currency',
  currency: 'ZAR',
  notation: 'compact',
  maximumFractionDigits: 1,
})

// Rounds the top of the chart up to a tidy number (e.g. 3 700 becomes 5 000)
function niceCeil(value) {
  const power = 10 ** Math.floor(Math.log10(value))
  const scaled = value / power
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10
  return nice * power
}

// Plain SVG bar chart: no chart library needed.
// totals = 12 numbers (Jan..Dec); highlightMonth = index to show in gold, or -1
export default function MonthlyIncomeChart({ year, totals, highlightMonth = -1 }) {
  const width = 640
  const height = 260
  const padLeft = 64
  const padRight = 12
  const padTop = 20
  const padBottom = 32
  const chartWidth = width - padLeft - padRight
  const chartHeight = height - padTop - padBottom

  const max = Math.max(...totals, 0)
  const top = max > 0 ? niceCeil(max) : 1000
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top)
  const slot = chartWidth / 12
  const barWidth = slot * 0.56

  return (
    <svg
      className="income-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Bar chart of monthly income for ${year}`}
    >
      {ticks.map((tick) => {
        const y = padTop + chartHeight - (tick / top) * chartHeight
        return (
          <g key={tick}>
            <line x1={padLeft} x2={width - padRight} y1={y} y2={y} className="chart-grid" />
            <text x={padLeft - 8} y={y + 4} textAnchor="end" className="chart-axis">
              {compact.format(tick)}
            </text>
          </g>
        )
      })}

      {totals.map((value, i) => {
        const barHeight = (value / top) * chartHeight
        const x = padLeft + i * slot + (slot - barWidth) / 2
        const y = padTop + chartHeight - barHeight
        return (
          <g key={MONTHS[i]}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              rx="6"
              className={i === highlightMonth ? 'chart-bar chart-bar-current' : 'chart-bar'}
            >
              <title>{`${MONTHS[i]} ${year}: ${formatPrice(value)}`}</title>
            </rect>
            <text x={x + barWidth / 2} y={height - padBottom + 20} textAnchor="middle" className="chart-axis">
              {MONTHS[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}